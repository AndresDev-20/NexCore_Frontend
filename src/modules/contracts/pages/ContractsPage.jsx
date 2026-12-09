import { FileSignature, Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { listContracts } from '../../../api/contracts.api';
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
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { ContractFormModal } from '../components/ContractFormModal';
import { RecurringRevenueKpis } from '../components/RecurringRevenueKpis';
import { CONTRACT_STATUSES, CONTRACT_TYPES, contractType, daysText, daysTone } from '../contract-labels';
import { useContractLookups } from '../hooks/useContractLookups';
import { ReportLinks } from '../../reports/components/ReportLinks';
import { FilterBar } from '../../../components/FilterPanel/FilterPanel';

const PAGE_SIZE = 15;

const VIEWS = [
  { value: 'open', label: 'Vigentes', params: {} },
  { value: 'draft', label: 'Borradores', params: { status: 'draft' } },
  { value: 'active', label: 'Activos', params: { status: 'active' } },
  { value: 'suspended', label: 'Suspendidos', params: { status: 'suspended' } },
  { value: 'ended', label: 'Terminados', params: { status: 'ended' } },
  { value: 'cancelled', label: 'Cancelados', params: { status: 'cancelled' } },
  { value: 'all', label: 'Todos', params: { includeClosed: true } },
];

/** Contratos con clientes: MRR y ARR arriba, y el listado con vistas por estado y filtros. */
export function ContractsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { can } = useAuth();
  const toast = useToast();
  const { lookups } = useContractLookups();
  const canCreate = can('contracts.create');

  const [view, setView] = useState('open');
  const [filters, setFilters] = useState(() => ({ clientId: searchParams.get('clientId') ?? '', type: '', ownerUserId: '' }));
  // Desde la ficha de un proyecto: filtro por proyecto (no tiene selector propio).
  const [projectId, setProjectId] = useState(() => searchParams.get('projectId') ?? '');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const [sort, setSort] = useState({ key: 'code', order: 'desc' });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ rows: [], meta: null, loading: true });
  const [activeCount, setActiveCount] = useState(null);
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const params = { page, limit: PAGE_SIZE, sort: sort.key, order: sort.order, ...VIEWS.find((v) => v.value === view).params };
    Object.entries(filters).forEach(([key, value]) => value && (params[key] = value));
    if (projectId) params.projectId = projectId;
    if (debouncedSearch) params.search = debouncedSearch;
    listContracts(params)
      .then(({ rows, meta }) => active && setResult({ rows, meta, loading: false }))
      .catch((error) => {
        if (!active) return;
        setResult({ rows: [], meta: null, loading: false });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar los contratos' });
      });
    return () => {
      active = false;
    };
  }, [view, filters, projectId, debouncedSearch, sort, page, toast]);

  useEffect(() => {
    listContracts({ status: 'active', limit: 1 })
      .then(({ meta }) => setActiveCount(meta?.total ?? 0))
      .catch(() => setActiveCount(0));
  }, []);

  const setFilter = (key) => (event) => {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: event.target.value }));
  };
  const hasFilters = Boolean(debouncedSearch || projectId || Object.values(filters).some(Boolean));

  const columns = [
    {
      key: 'code',
      header: 'Contrato',
      sortable: true,
      render: (c) => (
        <span className="ctr-cell">
          <span className="ctr-code">{c.code}</span>
          <span className="ctr-cell__main">{c.title}</span>
        </span>
      ),
    },
    {
      key: 'client',
      header: 'Cliente',
      render: (c) => (
        <span className="ctr-cell">
          <span>{c.client?.name}</span>
          {c.project && <span className="ctr-cell__meta">{`${c.project.code} · ${c.project.name}`}</span>}
        </span>
      ),
    },
    { key: 'type', header: 'Tipo', render: (c) => contractType(c.type).label },
    {
      key: 'endDate',
      header: 'Vigencia',
      sortable: true,
      render: (c) => (
        <span className="ctr-cell">
          <span className="tabular-nums">
            {c.startDate ? formatDateOnly(c.startDate) : 'Sin inicio'} – {c.endDate ? formatDateOnly(c.endDate) : 'indefinido'}
          </span>
          <span className="ctr-cell__badges">
            {c.daysToEnd !== null && <Badge tone={daysTone(c.daysToEnd)}>{c.daysToEnd < 0 ? `Venció ${daysText(c.daysToEnd).toLowerCase()}` : `Termina ${daysText(c.daysToEnd).toLowerCase()}`}</Badge>}
            {c.daysToNotice !== null && c.daysToNotice >= 0 && c.daysToNotice <= 45 && (
              <Badge tone={daysTone(c.daysToNotice)}>{`Aviso ${daysText(c.daysToNotice).toLowerCase()}`}</Badge>
            )}
            {c.autoRenew && <span className="ctr-cell__meta">Renovación automática</span>}
          </span>
        </span>
      ),
    },
    {
      key: 'value',
      header: 'Valor pactado',
      align: 'right',
      render: (c) => <span className="tabular-nums">{c.contractValue ? formatMoney(c.contractValue, c.currencyCode) : <span className="ctr-cell__none">—</span>}</span>,
    },
    {
      key: 'status',
      header: 'Estado',
      render: (c) => (
        <Badge tone={CONTRACT_STATUSES[c.status].tone} dot>
          {CONTRACT_STATUSES[c.status].label}
        </Badge>
      ),
    },
  ];

  const clientOptions = (lookups?.clients ?? []).map((c) => ({ value: c.id, label: c.isArchived ? `${c.name} (archivado)` : c.name }));
  const ownerOptions = (lookups?.users ?? []).map((u) => ({ value: u.id, label: u.fullName }));

  return (
    <>
      <RecurringRevenueKpis activeContracts={activeCount} />
      <ReportLinks
        links={[
          { key: 'recurring-services', label: 'Servicios recurrentes y MRR' },
          { key: 'recurring-services', label: 'MRR por cliente', params: { groupBy: 'client' } },
        ]}
      />

      <div className="ctr-toolbar">
        <div className="ctr-toolbar__views">
          <Segmented
            label="Filtrar contratos por estado"
            options={VIEWS}
            value={view}
            onChange={(value) => {
              setPage(1);
              setView(value);
            }}
          />
        </div>
        {canCreate && (
          <Button icon={Plus} onClick={() => setFormOpen(true)} disabled={!lookups}>
            Nuevo contrato
          </Button>
        )}
      </div>

      {projectId && (
        <p className="ctr-note">
          Mostrando los contratos de{' '}
          <strong>{(lookups?.projects ?? []).find((p) => p.id === projectId)?.code ?? 'un proyecto'}</strong>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setPage(1);
              setProjectId('');
            }}
          >
            Quitar filtro
          </Button>
        </p>
      )}

      <Card flush>
        <FilterBar className="ctr-filters" activeCount={[filters.clientId, filters.type, filters.ownerUserId].filter(Boolean).length}>
          <Input
            icon={Search}
            placeholder="Buscar por código o título"
            value={search}
            onChange={(event) => {
              setPage(1);
              setSearch(event.target.value);
            }}
            aria-label="Buscar contratos"
          />
          <Select aria-label="Cliente" placeholder="Todos los clientes" options={clientOptions} value={filters.clientId} onChange={setFilter('clientId')} />
          <Select
            aria-label="Tipo"
            placeholder="Todos los tipos"
            options={Object.entries(CONTRACT_TYPES).map(([value, { label }]) => ({ value, label }))}
            value={filters.type}
            onChange={setFilter('type')}
          />
          <Select aria-label="Responsable" placeholder="Cualquier responsable" options={ownerOptions} value={filters.ownerUserId} onChange={setFilter('ownerUserId')} />
        </FilterBar>
        <DataTable
          caption="Contratos"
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
          onRowClick={(c) => navigate(`/contracts/${c.id}`)}
          empty={{
            icon: FileSignature,
            title: hasFilters ? 'No hay contratos con esos filtros' : view === 'open' ? 'Aún no hay contratos' : 'No hay contratos en esta vista',
            description:
              !hasFilters && view === 'open' && canCreate ? 'Registra lo pactado con cada cliente: mantenimientos, soporte, suscripciones o desarrollos.' : undefined,
          }}
        />
      </Card>

      <ContractFormModal
        state={formOpen ? { mode: 'create', clientId: filters.clientId || undefined } : null}
        lookups={lookups}
        onClose={() => setFormOpen(false)}
        onSaved={(contract) => {
          setFormOpen(false);
          navigate(`/contracts/${contract.id}`);
        }}
      />
    </>
  );
}
