import { Package, Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listProducts } from '../../../api/products.api';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DataTable } from '../../../components/DataTable/DataTable';
import { Input } from '../../../components/Form/Input';
import { Segmented } from '../../../components/Segmented/Segmented';
import { useAuth } from '../../../hooks/useAuth';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDate } from '../../../utils/format';
import { ProductFormModal } from '../components/ProductFormModal';
import { useProductLookups } from '../hooks/useProductLookups';
import { PLAN_LABELS, PRODUCT_STATUSES } from '../product-labels';

const PAGE_SIZE = 15;
const VIEWS = [
  { value: 'active', label: 'Activos', params: {} },
  { value: 'retired', label: 'Retirados', params: { status: 'retired' } },
  { value: 'all', label: 'Todos', params: { includeRetired: true } },
];

/** Catálogo de productos: versión vigente, planes declarados y precios activos. */
export function ProductsPage() {
  const navigate = useNavigate();
  const { can } = useAuth();
  const toast = useToast();
  const canManage = can('products.manage');
  const lookups = useProductLookups(canManage);

  const [view, setView] = useState('active');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ rows: [], meta: null, loading: true });
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const params = { page, limit: PAGE_SIZE, ...VIEWS.find((v) => v.value === view).params };
    if (debouncedSearch) params.search = debouncedSearch;
    listProducts(params)
      .then(({ rows, meta }) => active && setResult({ rows, meta, loading: false }))
      .catch((error) => {
        if (!active) return;
        setResult({ rows: [], meta: null, loading: false });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar los productos' });
      });
    return () => {
      active = false;
    };
  }, [view, debouncedSearch, page, toast]);

  const columns = [
    {
      key: 'name',
      header: 'Producto',
      render: (p) => (
        <span className="prd-cell">
          <span className="prd-cell__main">{p.name}</span>
          <span className="prd-code">{p.code}</span>
        </span>
      ),
    },
    {
      key: 'version',
      header: 'Versión vigente',
      render: (p) =>
        p.currentManifest ? (
          <span className="prd-cell">
            <span className="tabular-nums">{p.currentManifest.productVersion}</span>
            <span className="prd-cell__meta">Recibido el {formatDate(p.currentManifest.receivedAt)}</span>
          </span>
        ) : (
          <Badge tone="warning">Sin manifiesto</Badge>
        ),
    },
    {
      key: 'plans',
      header: 'Planes',
      render: (p) =>
        p.currentManifest?.planCodes.length ? (
          <span className="prd-cell__badges">
            {p.currentManifest.planCodes.map((code) => (
              <Badge key={code}>{PLAN_LABELS[code]}</Badge>
            ))}
          </span>
        ) : (
          <span className="prd-cell__none">—</span>
        ),
    },
    {
      key: 'prices',
      header: 'Precios activos',
      align: 'right',
      render: (p) => (p.activePriceCount ? <span className="tabular-nums">{p.activePriceCount}</span> : <span className="prd-cell__none">Sin precios</span>),
    },
    {
      key: 'project',
      header: 'Proyecto',
      render: (p) => (p.project ? <span className="prd-cell__meta">{`${p.project.code} · ${p.project.name}`}</span> : <span className="prd-cell__none">—</span>),
    },
    {
      key: 'status',
      header: 'Estado',
      render: (p) => (
        <Badge tone={PRODUCT_STATUSES[p.status].tone} dot>
          {PRODUCT_STATUSES[p.status].label}
        </Badge>
      ),
    },
  ];

  return (
    <>
      <div className="prd-toolbar">
        <Segmented
          label="Filtrar productos por estado"
          options={VIEWS}
          value={view}
          onChange={(value) => {
            setPage(1);
            setView(value);
          }}
        />
        {canManage && (
          <Button icon={Plus} onClick={() => setFormOpen(true)}>
            Nuevo producto
          </Button>
        )}
      </div>

      <Card flush>
        <div className="prd-filters">
          <Input
            icon={Search}
            placeholder="Buscar por código o nombre"
            value={search}
            onChange={(event) => {
              setPage(1);
              setSearch(event.target.value);
            }}
            aria-label="Buscar productos"
          />
        </div>
        <DataTable
          caption="Productos"
          columns={columns}
          rows={result.rows}
          loading={result.loading}
          skeletonRows={4}
          pagination={result.meta}
          onPageChange={setPage}
          onRowClick={(p) => navigate(`/products/${p.id}`)}
          empty={{
            icon: Package,
            title: debouncedSearch ? 'No hay productos con esa búsqueda' : view === 'active' ? 'Aún no hay productos' : 'No hay productos en esta vista',
            description:
              !debouncedSearch && view === 'active' && canManage
                ? 'Registra cada sistema de Nexoon que se licencia (NexPOS, NexCita…) y sube su manifiesto para ponerle precio a sus planes.'
                : undefined,
          }}
        />
      </Card>

      <ProductFormModal
        state={formOpen ? { mode: 'create' } : null}
        lookups={lookups}
        onClose={() => setFormOpen(false)}
        onSaved={(product) => {
          setFormOpen(false);
          navigate(`/products/${product.id}`);
        }}
      />
    </>
  );
}
