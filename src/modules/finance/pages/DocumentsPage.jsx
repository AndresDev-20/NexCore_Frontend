import { AlertTriangle, CircleCheckBig, Plus, Repeat, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { listDocuments } from '../../../api/finance.api';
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
import { DocumentFormModal } from '../components/DocumentFormModal';
import { DOCUMENT_KINDS, DOCUMENT_STATUSES, DOCUMENT_VIEWS } from '../finance-documents';
import { useFinanceLookups } from '../hooks/useFinanceLookups';
import { FilterBar } from '../../../components/FilterPanel/FilterPanel';

const PAGE_SIZE = 15;

/** Listado de cuentas por cobrar o por pagar (`kind`), con filtros rápidos y búsqueda. */
export function DocumentsPage({ kind }) {
  const config = DOCUMENT_KINDS[kind];
  const { can } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { lookups } = useFinanceLookups();
  const canCreate = can('finance.create');
  const canRecordPaid = Boolean(config.canRecordPaid) && can(['finance.create']) && can('finance.approve');
  // Acceso directo a Contratos › Cobros (cuentas por cobrar; exige ambos permisos).
  const canGenerateRecurring = kind === 'receivable' && can('contracts.read') && can('finance.create');

  // Los enlaces desde la ficha del cliente o del proyecto llegan con el filtro en la URL.
  const [searchParams] = useSearchParams();
  const [view, setView] = useState(() =>
    searchParams.get('clientId') || searchParams.get('vendorId') || searchParams.get('projectId') || searchParams.get('serverId') ? 'all' : 'open'
  );
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const [partyId, setPartyId] = useState(() => searchParams.get(config.partyField) ?? '');
  const [projectId, setProjectId] = useState(() => searchParams.get('projectId') ?? '');
  // Cuentas por pagar de un servidor (enlace desde Infraestructura).
  const [serverId, setServerId] = useState(() => (config.serverLink ? searchParams.get('serverId') ?? '' : ''));
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ rows: [], meta: null, loading: true });
  const [formMode, setFormMode] = useState(null); // 'create' | 'paid'

  useEffect(() => {
    let active = true;
    const params = { page, limit: PAGE_SIZE };
    if (view !== 'all') params.status = view;
    // Lo vencido y lo abierto se leen mejor por fecha de vencimiento.
    if (view === 'overdue' || view === 'open') params.sort = 'dueDate';
    if (debouncedSearch) params.search = debouncedSearch;
    if (partyId) params[config.partyField] = partyId;
    if (projectId) params.projectId = projectId;
    if (serverId) params.serverId = serverId;
    listDocuments(kind, params)
      .then(({ rows, meta }) => active && setResult({ rows, meta, loading: false }))
      .catch((error) => {
        if (!active) return;
        setResult({ rows: [], meta: null, loading: false });
        toast.error(errorMessage(error), { title: `No se pudieron cargar las ${config.plural}` });
      });
    return () => {
      active = false;
    };
  }, [kind, config, view, debouncedSearch, partyId, projectId, serverId, page, toast]);

  const resetPage = (setter) => (value) => {
    setPage(1);
    setter(value);
  };

  const parties = lookups?.[config.partyLookup] ?? [];
  const projects = lookups?.projects ?? [];
  const servers = lookups?.servers ?? [];

  const columns = [
    {
      key: 'code',
      header: 'Código',
      render: (doc) => (doc.code ? <span className="finance-code">{doc.code}</span> : <Badge>Borrador</Badge>),
    },
    {
      key: 'party',
      header: config.partyLabel,
      render: (doc) => (
        <span className="finance-cell">
          <span className="finance-cell__main">{doc[config.partyAs]?.name}</span>
          <span className="finance-cell__meta finance-cell__clamp">{doc.concept}</span>
          {doc.recurringService?.contract && (
            <span className="finance-cell__meta">
              <Repeat aria-hidden="true" width={11} height={11} /> {doc.recurringService.contract.code} · cobro recurrente
            </span>
          )}
        </span>
      ),
    },
    {
      key: 'project',
      header: config.serverLink ? 'Imputado a' : 'Proyecto',
      render: (doc) =>
        doc.project ? (
          <span className="finance-cell">
            <span className="finance-code">{doc.project.code}</span>
            <span className="finance-cell__meta finance-cell__clamp">{doc.project.name}</span>
          </span>
        ) : doc.server ? (
          <span className="finance-cell">
            <span>{doc.server.name}</span>
            <span className="finance-cell__meta">Servidor (se reparte)</span>
          </span>
        ) : (
          <span className="finance-cell__none">{config.serverLink ? 'Gasto general' : '—'}</span>
        ),
    },
    {
      key: 'dueDate',
      header: 'Vence',
      render: (doc) => (
        <span className="finance-cell">
          <span className="tabular-nums">{formatDateOnly(doc.dueDate)}</span>
          {doc.isOverdue ? (
            <span className="finance-overdue">
              <AlertTriangle aria-hidden="true" /> Hace {doc.daysOverdue} día{doc.daysOverdue === 1 ? '' : 's'}
            </span>
          ) : (
            <span className="finance-cell__meta">Emitida {formatDateOnly(doc.issueDate)}</span>
          )}
        </span>
      ),
    },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      render: (doc) => <span className="tabular-nums">{formatMoney(doc.total, doc.currencyCode)}</span>,
    },
    {
      key: 'balance',
      header: 'Saldo',
      align: 'right',
      render: (doc) =>
        doc.status === 'void' || doc.status === 'draft' ? (
          <span className="finance-cell__none">—</span>
        ) : (
          <span className={`tabular-nums finance-cell__main${doc.isOverdue ? ' finance-amount--out' : ''}`}>{formatMoney(doc.balance, doc.currencyCode)}</span>
        ),
    },
    {
      key: 'status',
      header: 'Estado',
      render: (doc) => (
        <Badge tone={DOCUMENT_STATUSES[doc.status].tone} dot>
          {DOCUMENT_STATUSES[doc.status].label}
        </Badge>
      ),
    },
  ];

  const hasFilters = Boolean(debouncedSearch || partyId || projectId || serverId);

  return (
    <>
      <div className="finance-toolbar">
        <div className="finance-toolbar__period">
          <Segmented label={`Filtrar ${config.plural}`} options={DOCUMENT_VIEWS} value={view} onChange={resetPage(setView)} />
        </div>
        {(canCreate || canRecordPaid || canGenerateRecurring) && (
          <div className="finance-toolbar__actions">
            {canGenerateRecurring && (
              <Link to="/contracts/charges" className="button button--secondary button--md">
                <Repeat className="button__icon" aria-hidden="true" />
                <span className="button__label">Generar cobros recurrentes</span>
              </Link>
            )}
            {canRecordPaid && (
              <Button variant="secondary" icon={CircleCheckBig} onClick={() => setFormMode('paid')} disabled={!lookups}>
                Gasto ya pagado
              </Button>
            )}
            {canCreate && (
              <Button icon={Plus} onClick={() => setFormMode('create')} disabled={!lookups}>
                {config.newLabel}
              </Button>
            )}
          </div>
        )}
      </div>

      <Card flush>
        <FilterBar className="finance-filters finance-filters--three" activeCount={[partyId, projectId, serverId].filter(Boolean).length}>
          <Input
            icon={Search}
            placeholder="Buscar por código, concepto o n.º de factura"
            value={search}
            onChange={(event) => resetPage(setSearch)(event.target.value)}
            aria-label={`Buscar ${config.plural}`}
          />
          <Select
            aria-label={`Filtrar por ${config.partyLabel.toLowerCase()}`}
            value={partyId}
            onChange={(event) => resetPage(setPartyId)(event.target.value)}
            options={[{ value: '', label: `Todo ${config.partyLabel.toLowerCase()}` }, ...parties.map((p) => ({ value: p.id, label: p.isArchived ? `${p.name} (archivado)` : p.name }))]}
          />
          <Select
            aria-label="Filtrar por proyecto"
            value={projectId}
            onChange={(event) => resetPage(setProjectId)(event.target.value)}
            options={[{ value: '', label: 'Todo proyecto' }, ...projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))]}
          />
          {config.serverLink && (
            <Select
              aria-label="Filtrar por servidor"
              value={serverId}
              onChange={(event) => resetPage(setServerId)(event.target.value)}
              options={[{ value: '', label: 'Todo servidor' }, ...servers.map((s) => ({ value: s.id, label: s.status === 'cancelled' ? `${s.name} (cancelado)` : s.name }))]}
            />
          )}
        </FilterBar>
        <DataTable
          caption={config.plural}
          columns={columns}
          rows={result.rows}
          loading={result.loading}
          skeletonRows={6}
          pagination={result.meta}
          onPageChange={setPage}
          onRowClick={(doc) => navigate(`${config.path}/${doc.id}`)}
          empty={{
            icon: config.icon,
            title: hasFilters ? `No hay ${config.plural} con esos filtros` : view === 'overdue' ? 'Nada vencido' : `No hay ${config.plural} en esta vista`,
            description: hasFilters ? 'Cambia o limpia los filtros.' : view === 'open' && canCreate ? config.emptyText : undefined,
          }}
        />
      </Card>

      <DocumentFormModal
        kind={kind}
        state={formMode ? { mode: formMode } : null}
        lookups={lookups}
        onClose={() => setFormMode(null)}
        onSaved={(doc) => {
          setFormMode(null);
          navigate(`${config.path}/${doc.id}`);
        }}
      />
    </>
  );
}
