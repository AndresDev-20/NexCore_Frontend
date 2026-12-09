import { CirclePause, CirclePlay, Layers, Pencil, Plus, Power, RotateCcw, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { listInfrastructureServices, updateInfrastructureService } from '../../../api/infrastructure.api';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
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
import { CancelAssetModal } from '../components/CancelAssetModal';
import { ServiceFormModal } from '../components/ServiceFormModal';
import { ASSET_STATUSES, SERVICE_TYPES, daysLeftText, daysLeftTone, priceText, serviceType } from '../infrastructure-labels';
import { useInfrastructureLookups } from '../hooks/useInfrastructureLookups';
import { FilterBar } from '../../../components/FilterPanel/FilterPanel';

const PAGE_SIZE = 15;

const VIEWS = [
  { value: 'current', label: 'En uso', params: {} },
  { value: 'suspended', label: 'Suspendidos', params: { status: 'suspended' } },
  { value: 'cancelled', label: 'Cancelados', params: { status: 'cancelled' } },
  { value: 'all', label: 'Todos', params: { includeCancelled: true } },
];

/** Servicios de infraestructura: SSL, bases de datos, backups, APIs, correo, SaaS… */
export function ServicesPage() {
  const [searchParams] = useSearchParams();
  const { user: me, can } = useAuth();
  const toast = useToast();
  const { lookups } = useInfrastructureLookups();
  const canManage = can('infrastructure.manage');
  const canSeeCosts = can('infrastructure.financial');
  const today = todayIn(me.company?.timezone);

  const [view, setView] = useState('current');
  const [filters, setFilters] = useState(() => ({
    type: searchParams.get('type') ?? '',
    projectId: searchParams.get('projectId') ?? '',
    serverId: searchParams.get('serverId') ?? '',
  }));
  const [search, setSearch] = useState(() => searchParams.get('search') ?? '');
  const debouncedSearch = useDebouncedValue(search.trim());
  const [sort, setSort] = useState({ key: 'renewsOn', order: 'asc' });
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [result, setResult] = useState({ rows: [], meta: null, loading: true });
  const [formState, setFormState] = useState(null);
  const [action, setAction] = useState(null); // { kind: 'cancel' | 'suspend' | 'resume' | 'reactivate', service }

  useEffect(() => {
    let active = true;
    const params = { page, limit: PAGE_SIZE, sort: sort.key, order: sort.order, ...VIEWS.find((v) => v.value === view).params };
    Object.entries(filters).forEach(([key, value]) => value && (params[key] = value));
    if (debouncedSearch) params.search = debouncedSearch;
    listInfrastructureServices(params)
      .then(({ rows, meta }) => active && setResult({ rows, meta, loading: false }))
      .catch((error) => {
        if (!active) return;
        setResult({ rows: [], meta: null, loading: false });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar los servicios' });
      });
    return () => {
      active = false;
    };
  }, [view, filters, debouncedSearch, sort, page, refreshKey, toast]);

  const refresh = () => setRefreshKey((k) => k + 1);
  const setFilter = (key) => (event) => {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: event.target.value }));
  };
  const hasFilters = Boolean(debouncedSearch || Object.values(filters).some(Boolean));
  const open = (kind, service) => (event) => {
    event.stopPropagation();
    if (kind === 'edit') setFormState({ mode: 'edit', service });
    else setAction({ kind, service });
  };

  const cancel = async (date) => {
    await updateInfrastructureService(action.service.id, { status: 'cancelled', cancelledOn: date });
    toast.success(`"${action.service.name}" quedó cancelado.`);
    setAction(null);
    refresh();
  };

  const changeStatus = async () => {
    const status = action.kind === 'suspend' ? 'suspended' : 'active';
    try {
      await updateInfrastructureService(action.service.id, { status });
      toast.success(status === 'suspended' ? `"${action.service.name}" quedó suspendido.` : `"${action.service.name}" volvió a estar activo.`);
      setAction(null);
      refresh();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo cambiar el estado' });
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Servicio',
      sortable: true,
      render: (service) => {
        const type = serviceType(service.type);
        const Icon = type.icon;
        return (
          <span className="infra-links__name">
            <Icon aria-hidden="true" />
            <span className="infra-cell">
              <span className="infra-cell__main">{service.name}</span>
              <span className="infra-cell__meta">{[type.label, service.vendor?.name, service.planName].filter(Boolean).join(' · ')}</span>
            </span>
          </span>
        );
      },
    },
    {
      key: 'links',
      header: 'Vinculado a',
      render: (service) => {
        const links = [service.project && `${service.project.code} · ${service.project.name}`, service.server?.name, service.domain?.name].filter(Boolean);
        return links.length ? (
          <span className="infra-cell">
            <span>{links[0]}</span>
            {links.length > 1 && <span className="infra-cell__meta">{links.slice(1).join(' · ')}</span>}
          </span>
        ) : (
          <span className="infra-cell__none">Uso general</span>
        );
      },
    },
    {
      key: 'renewsOn',
      header: 'Renovación',
      sortable: true,
      render: (service) => {
        if (!service.renewsOn) return <span className="infra-cell__none">Sin fecha</span>;
        const daysLeft = daysBetween(today, service.renewsOn);
        return (
          <span className="infra-cell">
            <span>{formatDateOnly(service.renewsOn)}</span>
            {service.status !== 'cancelled' && (
              <span className="infra-cell__badges">
                <Badge tone={daysLeftTone(daysLeft)}>{daysLeftText(daysLeft)}</Badge>
                {service.autoRenew && <span className="infra-cell__meta">Automática</span>}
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
      header: 'Precio',
      align: 'right',
      render: (service) => <span className="tabular-nums">{priceText(service, formatMoney) ?? <span className="infra-cell__none">—</span>}</span>,
    });
  }

  columns.push({
    key: 'status',
    header: 'Estado',
    render: (service) => (
      <span className="infra-cell">
        <Badge tone={ASSET_STATUSES[service.status].tone} dot>
          {ASSET_STATUSES[service.status].label}
        </Badge>
        {service.cancelledOn && <span className="infra-cell__meta">Desde {formatDateOnly(service.cancelledOn)}</span>}
      </span>
    ),
  });

  if (canManage) {
    columns.push({
      key: 'actions',
      header: '',
      align: 'right',
      render: (service) => (
        <span className="infra-cell__badges">
          <Button variant="ghost" size="sm" icon={Pencil} iconOnly title="Editar" aria-label={`Editar ${service.name}`} onClick={open('edit', service)} />
          {service.status === 'active' && (
            <Button variant="ghost" size="sm" icon={CirclePause} iconOnly title="Suspender" aria-label={`Suspender ${service.name}`} onClick={open('suspend', service)} />
          )}
          {service.status === 'suspended' && (
            <Button variant="ghost" size="sm" icon={CirclePlay} iconOnly title="Reanudar" aria-label={`Reanudar ${service.name}`} onClick={open('resume', service)} />
          )}
          {service.status === 'cancelled' ? (
            <Button variant="ghost" size="sm" icon={RotateCcw} iconOnly title="Reactivar" aria-label={`Reactivar ${service.name}`} onClick={open('reactivate', service)} />
          ) : (
            <Button variant="ghost" size="sm" icon={Power} iconOnly title="Cancelar" aria-label={`Cancelar ${service.name}`} onClick={open('cancel', service)} />
          )}
        </span>
      ),
    });
  }

  const projectOptions = (lookups?.projects ?? []).filter((p) => !p.isArchived).map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }));
  const serverOptions = (lookups?.servers ?? []).map((s) => ({ value: s.id, label: s.status === 'cancelled' ? `${s.name} (cancelado)` : s.name }));
  const confirmCopy = {
    suspend: { title: '¿Suspender el servicio?', message: 'Queda registrado como suspendido y sigue apareciendo en Renovaciones.', label: 'Suspender', tone: 'danger' },
    resume: { title: '¿Reanudar el servicio?', message: 'Vuelve a estar activo.', label: 'Reanudar', tone: 'primary' },
    reactivate: { title: '¿Reactivar el servicio?', message: 'Vuelve a estar activo y a aparecer en Renovaciones.', label: 'Reactivar', tone: 'primary' },
  }[action?.kind];

  return (
    <>
      <div className="infra-toolbar">
        <div className="infra-toolbar__views">
          <Segmented
            label="Filtrar servicios por estado"
            options={VIEWS}
            value={view}
            onChange={(value) => {
              setPage(1);
              setView(value);
            }}
          />
        </div>
        {canManage && (
          <Button icon={Plus} onClick={() => setFormState({ mode: 'create' })} disabled={!lookups}>
            Nuevo servicio
          </Button>
        )}
      </div>

      <Card flush>
        <FilterBar className="infra-filters" activeCount={[filters.type, filters.projectId, filters.serverId].filter(Boolean).length}>
          <Input
            icon={Search}
            placeholder="Buscar por nombre o plan"
            value={search}
            onChange={(event) => {
              setPage(1);
              setSearch(event.target.value);
            }}
            aria-label="Buscar servicios"
          />
          <Select
            aria-label="Tipo"
            placeholder="Todos los tipos"
            options={Object.entries(SERVICE_TYPES).map(([value, { label }]) => ({ value, label }))}
            value={filters.type}
            onChange={setFilter('type')}
          />
          <Select aria-label="Proyecto" placeholder="Cualquier proyecto" options={projectOptions} value={filters.projectId} onChange={setFilter('projectId')} />
          <Select aria-label="Servidor" placeholder="Cualquier servidor" options={serverOptions} value={filters.serverId} onChange={setFilter('serverId')} />
        </FilterBar>
        <DataTable
          caption="Servicios de infraestructura"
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
          onRowClick={canManage && lookups ? (service) => setFormState({ mode: 'edit', service }) : undefined}
          empty={{
            icon: Layers,
            title: hasFilters ? 'No hay servicios con esos filtros' : view === 'current' ? 'Aún no hay servicios' : 'No hay servicios en esta vista',
            description:
              !hasFilters && view === 'current' && canManage ? 'Registra certificados, bases de datos, backups, APIs y suscripciones para no perder ninguna renovación.' : undefined,
          }}
        />
      </Card>

      <ServiceFormModal
        state={formState}
        lookups={lookups}
        onClose={() => setFormState(null)}
        onSaved={() => {
          setFormState(null);
          refresh();
        }}
      />

      <CancelAssetModal
        open={action?.kind === 'cancel'}
        title="Cancelar el servicio"
        description={`"${action?.service.name ?? ''}" deja de usarse. Se conserva con su historia.`}
        dateLabel="Cancelado el"
        today={today}
        consequence="Deja de aparecer en Renovaciones. Se puede reactivar después."
        confirmLabel="Cancelar servicio"
        onConfirm={cancel}
        onClose={() => setAction(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmCopy)}
        title={confirmCopy?.title ?? ''}
        message={confirmCopy?.message ?? ''}
        confirmLabel={confirmCopy?.label ?? ''}
        tone={confirmCopy?.tone}
        onConfirm={changeStatus}
        onClose={() => setAction(null)}
      />
    </>
  );
}
