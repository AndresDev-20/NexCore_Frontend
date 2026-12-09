import { KeyRound, Plus, Search, Server } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { listInstallations } from '../../../api/installations.api';
import { listProducts } from '../../../api/products.api';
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
import { timeAgo } from '../../notifications/notification-labels';
import { CredentialsModal } from '../components/CredentialsModal';
import { InstallationFormModal } from '../components/InstallationFormModal';
import { PublicKeyModal } from '../components/PublicKeyModal';
import { useInstallationLookups } from '../hooks/useInstallationLookups';
import { CONNECTION_STATES, INSTALLATION_ENVIRONMENTS, INSTALLATION_TENANCIES } from '../product-labels';
import { FilterBar } from '../../../components/FilterPanel/FilterPanel';

const PAGE_SIZE = 15;
const VIEWS = [
  { value: 'active', label: 'Activas' },
  { value: 'revoked', label: 'Revocadas' },
  { value: 'all', label: 'Todas' },
];

/** Despliegues de los productos: estado de conexión, versión, ambiente y clientes. */
export function InstallationsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { can } = useAuth();
  const toast = useToast();
  const canManage = can('products.manage');
  const lookups = useInstallationLookups(canManage);

  const [view, setView] = useState('active');
  const [productId, setProductId] = useState(() => searchParams.get('productId') ?? '');
  const [environment, setEnvironment] = useState('');
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ rows: [], meta: null, loading: true });
  const [formOpen, setFormOpen] = useState(false);
  const [created, setCreated] = useState(null);
  const [keyOpen, setKeyOpen] = useState(false);

  useEffect(() => {
    listProducts({ limit: 100, includeRetired: true })
      .then(({ rows }) => setProducts(rows))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    const params = { page, limit: PAGE_SIZE, status: view };
    if (productId) params.productId = productId;
    if (environment) params.environment = environment;
    if (debouncedSearch) params.search = debouncedSearch;
    listInstallations(params)
      .then(({ rows, meta }) => active && setResult({ rows, meta, loading: false }))
      .catch((error) => {
        if (!active) return;
        setResult({ rows: [], meta: null, loading: false });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar las instalaciones' });
      });
    return () => {
      active = false;
    };
  }, [view, productId, environment, debouncedSearch, page, toast]);

  const columns = [
    {
      key: 'name',
      header: 'Instalación',
      render: (i) => (
        <span className="prd-cell">
          <span className="prd-cell__main">{i.name}</span>
          <span className="prd-cell__meta">{i.product?.name}</span>
        </span>
      ),
    },
    {
      key: 'connection',
      header: 'Conexión',
      render: (i) => {
        const state = CONNECTION_STATES[i.connection.state];
        return (
          <span className="prd-cell">
            <Badge tone={state.tone} dot>
              {state.label}
            </Badge>
            {i.connection.lastHeartbeatAt && <span className="prd-cell__meta">Último heartbeat {timeAgo(i.connection.lastHeartbeatAt)}</span>}
          </span>
        );
      },
    },
    {
      key: 'version',
      header: 'Versión',
      render: (i) => (i.connection.reportedVersion ? <span className="tabular-nums">{i.connection.reportedVersion}</span> : <span className="prd-cell__none">—</span>),
    },
    {
      key: 'clients',
      header: 'Clientes',
      render: (i) =>
        i.tenancy === 'single' ? (
          i.client ? <span>{i.client.name}</span> : <span className="prd-cell__none">Sin asignar</span>
        ) : (
          <span className="prd-cell">
            <span>{INSTALLATION_TENANCIES.multi.label}</span>
            <span className="prd-cell__meta">{i.tenantCount === 1 ? '1 tenant' : `${i.tenantCount} tenants`}</span>
          </span>
        ),
    },
    { key: 'environment', header: 'Ambiente', render: (i) => <Badge tone={INSTALLATION_ENVIRONMENTS[i.environment].tone}>{INSTALLATION_ENVIRONMENTS[i.environment].label}</Badge> },
  ];

  const hasFilters = Boolean(debouncedSearch || productId || environment);

  return (
    <>
      <div className="prd-toolbar">
        <Segmented
          label="Filtrar instalaciones por estado"
          options={VIEWS}
          value={view}
          onChange={(value) => {
            setPage(1);
            setView(value);
          }}
        />
        <div className="prd-toolbar__actions">
          <Button variant="secondary" icon={KeyRound} onClick={() => setKeyOpen(true)}>
            Llave pública
          </Button>
          {canManage && (
            <Button icon={Plus} onClick={() => setFormOpen(true)} disabled={!lookups}>
              Nueva instalación
            </Button>
          )}
        </div>
      </div>

      <Card flush>
        <FilterBar className="prd-filters prd-filters--three" activeCount={[productId, environment].filter(Boolean).length}>
          <Input
            icon={Search}
            placeholder="Buscar por nombre"
            value={search}
            onChange={(event) => {
              setPage(1);
              setSearch(event.target.value);
            }}
            aria-label="Buscar instalaciones"
          />
          <Select
            aria-label="Producto"
            options={[{ value: '', label: 'Todos los productos' }, ...products.map((p) => ({ value: p.id, label: p.name }))]}
            value={productId}
            onChange={(event) => {
              setPage(1);
              setProductId(event.target.value);
            }}
          />
          <Select
            aria-label="Ambiente"
            options={[{ value: '', label: 'Todos los ambientes' }, ...Object.entries(INSTALLATION_ENVIRONMENTS).map(([value, { label }]) => ({ value, label }))]}
            value={environment}
            onChange={(event) => {
              setPage(1);
              setEnvironment(event.target.value);
            }}
          />
        </FilterBar>
        <DataTable
          caption="Instalaciones"
          columns={columns}
          rows={result.rows}
          loading={result.loading}
          skeletonRows={4}
          pagination={result.meta}
          onPageChange={setPage}
          onRowClick={(i) => navigate(`/products/installations/${i.id}`)}
          empty={{
            icon: Server,
            title: hasFilters ? 'No hay instalaciones con esos filtros' : view === 'active' ? 'Aún no hay instalaciones' : 'No hay instalaciones en esta vista',
            description:
              !hasFilters && view === 'active' && canManage ? 'Registra cada despliegue de un producto para darle sus credenciales y controlar sus licencias.' : undefined,
          }}
        />
      </Card>

      <InstallationFormModal
        state={formOpen ? { mode: 'create', productId: productId || undefined } : null}
        lookups={lookups}
        onClose={() => setFormOpen(false)}
        onSaved={(result) => {
          setFormOpen(false);
          setCreated(result);
        }}
      />
      <PublicKeyModal open={keyOpen} onClose={() => setKeyOpen(false)} />
      <CredentialsModal
        result={created}
        reason="created"
        onClose={() => {
          const id = created.installation.id;
          setCreated(null);
          navigate(`/products/installations/${id}`);
        }}
      />
    </>
  );
}
