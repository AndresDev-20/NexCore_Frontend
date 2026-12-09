import { ArrowRightLeft, Globe, Pencil, Plus, Power, RotateCcw, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { listDomains, updateDomain } from '../../../api/infrastructure.api';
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
import { addDays, daysBetween, todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { CancelAssetModal } from '../components/CancelAssetModal';
import { DomainFormModal } from '../components/DomainFormModal';
import { DOMAIN_STATUSES, EXPIRED_DOMAIN, daysLeftText, daysLeftTone, priceText } from '../infrastructure-labels';
import { useInfrastructureLookups } from '../hooks/useInfrastructureLookups';
import { sslDaysText, sslStatusOf } from '../monitoring/monitoring-labels';
import { FilterBar } from '../../../components/FilterPanel/FilterPanel';

const PAGE_SIZE = 15;
const UPCOMING_DAYS = 60;

const VIEWS = [
  { value: 'active', label: 'Activos' },
  { value: 'upcoming', label: `Vencen en ${UPCOMING_DAYS} días` },
  { value: 'expired', label: 'Vencidos' },
  { value: 'all', label: 'Todos' },
];

/** Dominios de Nexoon y de sus clientes: vencimiento, a qué proyecto pertenecen y a qué servidor apuntan. */
export function DomainsPage() {
  const [searchParams] = useSearchParams();
  const { user: me, can } = useAuth();
  const toast = useToast();
  const { lookups, reload: reloadLookups } = useInfrastructureLookups();
  const canManage = can('infrastructure.manage');
  const canSeeCosts = can('infrastructure.financial');
  const today = todayIn(me.company?.timezone);

  const [view, setView] = useState('active');
  const [filters, setFilters] = useState(() => ({
    projectId: searchParams.get('projectId') ?? '',
    clientId: searchParams.get('clientId') ?? '',
    serverId: searchParams.get('serverId') ?? '',
  }));
  const [search, setSearch] = useState(() => searchParams.get('search') ?? '');
  const debouncedSearch = useDebouncedValue(search.trim());
  const [sort, setSort] = useState({ key: 'expiresOn', order: 'asc' });
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [result, setResult] = useState({ rows: [], meta: null, loading: true });
  const [formState, setFormState] = useState(null);
  const [action, setAction] = useState(null); // { kind: 'transferred' | 'cancelled' | 'reactivate', domain }

  useEffect(() => {
    let active = true;
    const params = { page, limit: PAGE_SIZE, sort: sort.key, order: sort.order };
    if (view === 'upcoming') params.expiresBefore = addDays(today, UPCOMING_DAYS);
    if (view === 'expired') params.expired = true;
    if (view === 'all') params.includeEnded = true;
    Object.entries(filters).forEach(([key, value]) => value && (params[key] = value));
    if (debouncedSearch) params.search = debouncedSearch;
    listDomains(params)
      .then(({ rows, meta }) => active && setResult({ rows, meta, loading: false }))
      .catch((error) => {
        if (!active) return;
        setResult({ rows: [], meta: null, loading: false });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar los dominios' });
      });
    return () => {
      active = false;
    };
  }, [view, filters, debouncedSearch, sort, page, refreshKey, today, toast]);

  const refresh = () => setRefreshKey((k) => k + 1);
  const setFilter = (key) => (event) => {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: event.target.value }));
  };
  const hasFilters = Boolean(debouncedSearch || Object.values(filters).some(Boolean));
  const open = (kind, domain) => (event) => {
    event.stopPropagation();
    if (kind === 'edit') setFormState({ mode: 'edit', domain });
    else setAction({ kind, domain });
  };

  const finish = async (date) => {
    const { kind, domain } = action;
    await updateDomain(domain.id, { status: kind, endedOn: date });
    toast.success(kind === 'transferred' ? `"${domain.name}" quedó como transferido.` : `"${domain.name}" quedó cancelado.`);
    setAction(null);
    reloadLookups();
    refresh();
  };

  const reactivate = async () => {
    try {
      await updateDomain(action.domain.id, { status: 'active' });
      toast.success(`"${action.domain.name}" volvió a estar activo. Revisa su fecha de vencimiento.`);
      setAction(null);
      reloadLookups();
      refresh();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo reactivar' });
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Dominio',
      sortable: true,
      render: (domain) => (
        <span className="infra-cell">
          <span className="infra-cell__main">{domain.name}</span>
          {(domain.registrar || domain.dnsProvider) && (
            <span className="infra-cell__meta">{[domain.registrar?.name, domain.dnsProvider && `DNS: ${domain.dnsProvider}`].filter(Boolean).join(' · ')}</span>
          )}
        </span>
      ),
    },
    {
      key: 'owner',
      header: 'Proyecto o cliente',
      render: (domain) =>
        domain.project || domain.client ? (
          <span className="infra-cell">
            {domain.project && <span>{`${domain.project.code} · ${domain.project.name}`}</span>}
            {domain.client && <span className="infra-cell__meta">{domain.client.name}</span>}
          </span>
        ) : (
          <span className="infra-cell__none">Nexoon</span>
        ),
    },
    {
      key: 'server',
      header: 'Servidor',
      render: (domain) => domain.server?.name ?? <span className="infra-cell__none">—</span>,
    },
    {
      key: 'expiresOn',
      header: 'Vencimiento',
      sortable: true,
      render: (domain) => {
        if (!domain.expiresOn) return <span className="infra-cell__none">Sin fecha</span>;
        const daysLeft = daysBetween(today, domain.expiresOn);
        return (
          <span className="infra-cell">
            <span>{formatDateOnly(domain.expiresOn)}</span>
            {domain.status === 'active' && (
              <span className="infra-cell__badges">
                <Badge tone={daysLeftTone(daysLeft)}>{daysLeftText(daysLeft)}</Badge>
                {domain.autoRenew && <span className="infra-cell__meta">Automática</span>}
              </span>
            )}
          </span>
        );
      },
    },
  ];

  columns.push({
    key: 'ssl',
    header: 'Certificado',
    render: (domain) => {
      if (domain.status !== 'active') return <span className="infra-cell__none">—</span>;
      const ssl = sslStatusOf(domain.ssl);
      return (
        <span className="infra-cell">
          <Badge tone={ssl.tone}>{ssl.label}</Badge>
          {domain.ssl && <span className="infra-cell__meta">{sslDaysText(domain.ssl) ?? domain.ssl.error}</span>}
        </span>
      );
    },
  });

  if (canSeeCosts) {
    columns.push({
      key: 'price',
      header: 'Precio',
      align: 'right',
      render: (domain) => <span className="tabular-nums">{priceText(domain, formatMoney) ?? <span className="infra-cell__none">—</span>}</span>,
    });
  }

  columns.push({
    key: 'status',
    header: 'Estado',
    render: (domain) => {
      const badge = domain.isExpired ? EXPIRED_DOMAIN : DOMAIN_STATUSES[domain.status];
      return (
        <span className="infra-cell">
          <Badge tone={badge.tone} dot>
            {badge.label}
          </Badge>
          {domain.endedOn && <span className="infra-cell__meta">Desde {formatDateOnly(domain.endedOn)}</span>}
        </span>
      );
    },
  });

  if (canManage) {
    columns.push({
      key: 'actions',
      header: '',
      align: 'right',
      render: (domain) => (
        <span className="infra-cell__badges">
          <Button variant="ghost" size="sm" icon={Pencil} iconOnly title="Editar" aria-label={`Editar ${domain.name}`} onClick={open('edit', domain)} />
          {domain.status === 'active' ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                icon={ArrowRightLeft}
                iconOnly
                title="Transferido"
                aria-label={`Marcar ${domain.name} como transferido`}
                onClick={open('transferred', domain)}
              />
              <Button variant="ghost" size="sm" icon={Power} iconOnly title="Cancelar" aria-label={`Cancelar ${domain.name}`} onClick={open('cancelled', domain)} />
            </>
          ) : (
            <Button variant="ghost" size="sm" icon={RotateCcw} iconOnly title="Reactivar" aria-label={`Reactivar ${domain.name}`} onClick={open('reactivate', domain)} />
          )}
        </span>
      ),
    });
  }

  const projectOptions = (lookups?.projects ?? []).filter((p) => !p.isArchived).map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }));
  const clientOptions = (lookups?.clients ?? []).filter((c) => !c.isArchived).map((c) => ({ value: c.id, label: c.name }));
  const serverOptions = (lookups?.servers ?? []).map((s) => ({ value: s.id, label: s.status === 'cancelled' ? `${s.name} (cancelado)` : s.name }));
  const ending = action && action.kind !== 'reactivate';

  return (
    <>
      <div className="infra-toolbar">
        <div className="infra-toolbar__views">
          <Segmented
            label="Filtrar dominios"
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
            Nuevo dominio
          </Button>
        )}
      </div>

      <Card flush>
        <FilterBar className="infra-filters" activeCount={[filters.projectId, filters.clientId, filters.serverId].filter(Boolean).length}>
          <Input
            icon={Search}
            placeholder="Buscar dominio"
            value={search}
            onChange={(event) => {
              setPage(1);
              setSearch(event.target.value);
            }}
            aria-label="Buscar dominios"
          />
          <Select aria-label="Proyecto" placeholder="Cualquier proyecto" options={projectOptions} value={filters.projectId} onChange={setFilter('projectId')} />
          <Select aria-label="Cliente" placeholder="Cualquier cliente" options={clientOptions} value={filters.clientId} onChange={setFilter('clientId')} />
          <Select aria-label="Servidor" placeholder="Cualquier servidor" options={serverOptions} value={filters.serverId} onChange={setFilter('serverId')} />
        </FilterBar>
        <DataTable
          caption="Dominios"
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
          onRowClick={canManage && lookups ? (domain) => setFormState({ mode: 'edit', domain }) : undefined}
          empty={{
            icon: Globe,
            title: hasFilters
              ? 'No hay dominios con esos filtros'
              : view === 'expired'
                ? 'Ningún dominio activo está vencido'
                : view === 'upcoming'
                  ? `Ningún dominio vence en los próximos ${UPCOMING_DAYS} días`
                  : 'Aún no hay dominios',
            description: !hasFilters && view === 'active' && canManage ? 'Registra los dominios de Nexoon y de sus clientes para no perder ninguna renovación.' : undefined,
          }}
        />
      </Card>

      <DomainFormModal
        state={formState}
        lookups={lookups}
        onClose={() => setFormState(null)}
        onSaved={() => {
          setFormState(null);
          reloadLookups();
          refresh();
        }}
      />

      <CancelAssetModal
        open={Boolean(ending)}
        title={action?.kind === 'transferred' ? 'Dominio transferido' : 'Cancelar el dominio'}
        description={
          action?.kind === 'transferred'
            ? `"${action?.domain.name}" pasó a otro titular o registrador fuera del control de Nexoon.`
            : `"${action?.domain.name ?? ''}" deja de renovarse. Se conserva con su historia.`
        }
        dateLabel={action?.kind === 'transferred' ? 'Transferido el' : 'Cancelado el'}
        today={today}
        consequence="Deja de aparecer en Renovaciones. Se puede reactivar después."
        confirmLabel={action?.kind === 'transferred' ? 'Marcar como transferido' : 'Cancelar dominio'}
        onConfirm={finish}
        onClose={() => setAction(null)}
      />

      <ConfirmDialog
        open={action?.kind === 'reactivate'}
        title="¿Reactivar el dominio?"
        message={`"${action?.domain.name ?? ''}" vuelve a estar activo y a aparecer en Renovaciones.`}
        confirmLabel="Reactivar"
        onConfirm={reactivate}
        onClose={() => setAction(null)}
      />
    </>
  );
}
