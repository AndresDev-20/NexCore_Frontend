import { Plus, Search, Server } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { listServers } from '../../../api/infrastructure.api';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DataTable } from '../../../components/DataTable/DataTable';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Segmented } from '../../../components/Segmented/Segmented';
import { useAuth } from '../../../hooks/useAuth';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { useToast } from '../../../hooks/useToast';
import { daysBetween, todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { AllocationBar } from '../components/AllocationBar';
import { ServerFormModal } from '../components/ServerFormModal';
import { ASSET_STATUSES, SERVER_KINDS, daysLeftText, daysLeftTone, priceText } from '../infrastructure-labels';
import { useInfrastructureLookups } from '../hooks/useInfrastructureLookups';
import { FilterBar } from '../../../components/FilterPanel/FilterPanel';

const PAGE_SIZE = 15;

const VIEWS = [
  { value: 'current', label: 'En uso', params: {} },
  { value: 'suspended', label: 'Suspendidos', params: { status: 'suspended' } },
  { value: 'cancelled', label: 'Cancelados', params: { status: 'cancelled' } },
  { value: 'all', label: 'Todos', params: { includeCancelled: true } },
];

/** Servidores de Nexoon: estado, renovación, precio (con permiso) y a qué proyectos se reparte su costo. */
export function ServersPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user: me, can } = useAuth();
  const toast = useToast();
  const { lookups, reload: reloadLookups } = useInfrastructureLookups();
  const canManage = can('infrastructure.manage');
  const canSeeCosts = can('infrastructure.financial');
  const today = todayIn(me.company?.timezone);

  const [view, setView] = useState('current');
  const [filters, setFilters] = useState(() => ({ kind: '', vendorId: '', projectId: searchParams.get('projectId') ?? '' }));
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const [sort, setSort] = useState({ key: 'name', order: 'asc' });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ rows: [], meta: null, loading: true });
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const params = { page, limit: PAGE_SIZE, sort: sort.key, order: sort.order, ...VIEWS.find((v) => v.value === view).params };
    Object.entries(filters).forEach(([key, value]) => value && (params[key] = value));
    if (debouncedSearch) params.search = debouncedSearch;
    listServers(params)
      .then(({ rows, meta }) => active && setResult({ rows, meta, loading: false }))
      .catch((error) => {
        if (!active) return;
        setResult({ rows: [], meta: null, loading: false });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar los servidores' });
      });
    return () => {
      active = false;
    };
  }, [view, filters, debouncedSearch, sort, page, toast]);

  const setFilter = (key) => (event) => {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: event.target.value }));
  };
  const hasFilters = Boolean(debouncedSearch || Object.values(filters).some(Boolean));

  const columns = [
    {
      key: 'name',
      header: 'Servidor',
      sortable: true,
      render: (server) => (
        <span className="infra-cell">
          <span className="infra-cell__main">{server.name}</span>
          {(server.hostname || server.ipAddress) && (
            <span className="infra-cell__meta infra-cell__mono">{[server.hostname, server.ipAddress].filter(Boolean).join(' · ')}</span>
          )}
        </span>
      ),
    },
    {
      key: 'vendor',
      header: 'Proveedor y plan',
      render: (server) => (
        <span className="infra-cell">
          <span>{server.vendor?.name ?? <span className="infra-cell__none">Sin proveedor</span>}</span>
          <span className="infra-cell__meta">{[SERVER_KINDS[server.kind]?.label, server.planName].filter(Boolean).join(' · ')}</span>
        </span>
      ),
    },
    {
      key: 'allocation',
      header: 'Reparto hoy',
      render: (server) => (server.status === 'cancelled' ? <span className="infra-cell__none">—</span> : <AllocationBar allocation={server.allocation} />),
    },
    {
      key: 'renewsOn',
      header: 'Renovación',
      sortable: true,
      render: (server) => {
        if (!server.renewsOn) return <span className="infra-cell__none">Sin fecha</span>;
        const daysLeft = daysBetween(today, server.renewsOn);
        return (
          <span className="infra-cell">
            <span>{formatDateOnly(server.renewsOn)}</span>
            {server.status !== 'cancelled' && (
              <span className="infra-cell__badges">
                <Badge tone={daysLeftTone(daysLeft)}>{daysLeftText(daysLeft)}</Badge>
                {server.autoRenew && <span className="infra-cell__meta">Automática</span>}
              </span>
            )}
          </span>
        );
      },
    },
  ];

  if (canSeeCosts) {
    columns.push({
      key: 'price',
      header: 'Precio contratado',
      align: 'right',
      render: (server) => <span className="tabular-nums">{priceText(server, formatMoney) ?? <span className="infra-cell__none">—</span>}</span>,
    });
  }

  columns.push({
    key: 'status',
    header: 'Estado',
    render: (server) => (
      <Badge tone={ASSET_STATUSES[server.status].tone} dot>
        {ASSET_STATUSES[server.status].label}
      </Badge>
    ),
  });

  const vendorOptions = (lookups?.vendors ?? []).map((v) => ({ value: v.id, label: v.isArchived ? `${v.name} (archivado)` : v.name }));
  const projectOptions = (lookups?.projects ?? []).filter((p) => !p.isArchived).map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }));

  return (
    <>
      <div className="infra-toolbar">
        <div className="infra-toolbar__views">
          <Segmented
            label="Filtrar servidores por estado"
            options={VIEWS}
            value={view}
            onChange={(value) => {
              setPage(1);
              setView(value);
            }}
          />
        </div>
        {canManage && (
          <Button icon={Plus} onClick={() => setFormOpen(true)} disabled={!lookups}>
            Nuevo servidor
          </Button>
        )}
      </div>

      <Card flush>
        <FilterBar className="infra-filters" activeCount={[filters.kind, filters.vendorId, filters.projectId].filter(Boolean).length}>
          <Input
            icon={Search}
            placeholder="Buscar por nombre, hostname o IP"
            value={search}
            onChange={(event) => {
              setPage(1);
              setSearch(event.target.value);
            }}
            aria-label="Buscar servidores"
          />
          <Select
            aria-label="Tipo"
            placeholder="Todos los tipos"
            options={Object.entries(SERVER_KINDS).map(([value, { label }]) => ({ value, label }))}
            value={filters.kind}
            onChange={setFilter('kind')}
          />
          <Select aria-label="Proveedor" placeholder="Todos los proveedores" options={vendorOptions} value={filters.vendorId} onChange={setFilter('vendorId')} />
          <Select aria-label="Proyecto" placeholder="Cualquier proyecto" options={projectOptions} value={filters.projectId} onChange={setFilter('projectId')} />
        </FilterBar>
        <DataTable
          caption="Servidores"
          columns={columns}
          rows={result.rows}
          loading={result.loading}
          skeletonRows={5}
          sort={sort}
          onSortChange={(next) => {
            setPage(1);
            setSort(next);
          }}
          pagination={result.meta}
          onPageChange={setPage}
          onRowClick={(server) => navigate(`/infrastructure/servers/${server.id}`)}
          empty={{
            icon: Server,
            title: hasFilters ? 'No hay servidores con esos filtros' : view === 'current' ? 'Aún no hay servidores' : 'No hay servidores en esta vista',
            description:
              !hasFilters && view === 'current' && canManage
                ? 'Registra los VPS, hosting y nubes donde corren los proyectos de Nexoon para repartir su costo.'
                : undefined,
          }}
        />
      </Card>

      <ServerFormModal
        state={formOpen ? { mode: 'create' } : null}
        lookups={lookups}
        onClose={() => setFormOpen(false)}
        onSaved={(server) => {
          setFormOpen(false);
          reloadLookups();
          navigate(`/infrastructure/servers/${server.id}`);
        }}
      />
    </>
  );
}
