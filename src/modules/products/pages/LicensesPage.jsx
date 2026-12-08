import { BadgeCheck, Plus, RefreshCcw, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { evaluateLicenses, listLicenses } from '../../../api/licenses.api';
import { listProducts } from '../../../api/products.api';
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
import { formatDateOnly } from '../../../utils/format';
import { ActivateLicenseModal } from '../components/ActivateLicenseModal';
import { LicenseStatusBadge } from '../components/LicenseStatusBadge';
import { PLAN_LABELS, priceText } from '../product-labels';

const PAGE_SIZE = 15;
const VIEWS = [
  { value: 'open', label: 'Vigentes', params: {} },
  { value: 'trial', label: 'Prueba', params: { status: 'trial' } },
  { value: 'active', label: 'Activas', params: { status: 'active' } },
  { value: 'past_due', label: 'Pago vencido', params: { status: 'past_due' } },
  { value: 'suspended', label: 'Suspendidas', params: { status: 'suspended' } },
  { value: 'cancelled', label: 'Canceladas', params: { status: 'cancelled' } },
  { value: 'all', label: 'Todas', params: { status: 'all' } },
];

/** Licencias: qué plan tiene cada cliente en cada producto, su estado y su cobro. */
export function LicensesPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { can } = useAuth();
  const toast = useToast();
  const canManage = can('licenses.manage');

  const [view, setView] = useState('open');
  const [productId, setProductId] = useState(() => searchParams.get('productId') ?? '');
  const clientId = searchParams.get('clientId') ?? '';
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState({ rows: [], meta: null, loading: true });
  const [activating, setActivating] = useState(false);
  const [evaluating, setEvaluating] = useState(false);

  useEffect(() => {
    listProducts({ limit: 100, includeRetired: true })
      .then(({ rows }) => setProducts(rows))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    const params = { page, limit: PAGE_SIZE, ...VIEWS.find((v) => v.value === view).params };
    if (productId) params.productId = productId;
    if (clientId) params.clientId = clientId;
    if (debouncedSearch) params.search = debouncedSearch;
    listLicenses(params)
      .then(({ rows, meta }) => active && setResult({ rows, meta, loading: false }))
      .catch((error) => {
        if (!active) return;
        setResult({ rows: [], meta: null, loading: false });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar las licencias' });
      });
    return () => {
      active = false;
    };
  }, [view, productId, clientId, debouncedSearch, page, version, toast]);

  const evaluate = async () => {
    setEvaluating(true);
    try {
      const r = await evaluateLicenses();
      const changes = [
        r.pastDue && `${r.pastDue} con pago vencido`,
        r.suspended && `${r.suspended} suspendida${r.suspended === 1 ? '' : 's'}`,
        r.recovered && `${r.recovered} al día de nuevo`,
      ].filter(Boolean);
      if (changes.length) toast.success(`Revisadas ${r.checked}: ${changes.join(', ')}.`, { title: 'Pagos revisados' });
      else toast.info(`Revisadas ${r.checked}: no hubo cambios.`, { title: 'Pagos revisados' });
      setVersion((v) => v + 1);
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudieron revisar los pagos' });
    } finally {
      setEvaluating(false);
    }
  };

  const columns = [
    {
      key: 'client',
      header: 'Cliente',
      render: (l) => (
        <span className="prd-cell">
          <span className="prd-cell__main">{l.client?.name}</span>
          <span className="prd-cell__meta">
            {l.installation?.name}
            {l.installation?.tenancy === 'multi' ? ` · ${l.tenant?.tenantRef}` : ''}
          </span>
        </span>
      ),
    },
    {
      key: 'plan',
      header: 'Producto y plan',
      render: (l) => (
        <span className="prd-cell">
          <span>{l.product?.name}</span>
          <span className="prd-cell__meta">Plan {PLAN_LABELS[l.planCode]}</span>
        </span>
      ),
    },
    { key: 'status', header: 'Estado', render: (l) => <LicenseStatusBadge license={l} /> },
    {
      key: 'billing',
      header: 'Cobro',
      render: (l) =>
        l.isTrial ? (
          <span className="prd-cell__meta">Prueba hasta el {formatDateOnly(l.trialEndsOn)}</span>
        ) : (
          <span className="prd-cell">
            <span className="tabular-nums">{priceText(l.price)}</span>
            {l.recurringService?.nextBillingDate && <span className="prd-cell__meta">Próximo cobro: {formatDateOnly(l.recurringService.nextBillingDate)}</span>}
          </span>
        ),
    },
    {
      key: 'dates',
      header: 'Vigencia',
      render: (l) =>
        l.status === 'past_due' && l.graceUntil ? (
          <span className="prd-cell__meta prd-text--warning">Gracia hasta el {formatDateOnly(l.graceUntil)}</span>
        ) : (
          <span className="prd-cell__meta">
            Desde el {formatDateOnly(l.startsOn)}
            {l.validUntil ? ` · hasta el ${formatDateOnly(l.validUntil)}` : ''}
          </span>
        ),
    },
  ];

  const hasFilters = Boolean(debouncedSearch || productId || clientId);
  // Llega desde la ficha del cliente: su nombre viene en el estado de la navegación.
  const clientName = location.state?.clientName ?? result.rows[0]?.client?.name;

  return (
    <>
      <div className="prd-toolbar">
        <div className="prd-toolbar__views">
          <Segmented
            label="Filtrar licencias por estado"
            options={VIEWS}
            value={view}
            onChange={(value) => {
              setPage(1);
              setView(value);
            }}
          />
        </div>
        {canManage && (
          <div className="prd-toolbar__actions">
            <Button variant="secondary" icon={RefreshCcw} loading={evaluating} onClick={evaluate} title="Revisa ya las pruebas vencidas y los cobros vencidos o pagados">
              Revisar pagos ahora
            </Button>
            <Button icon={Plus} onClick={() => setActivating(true)}>
              Activar licencia
            </Button>
          </div>
        )}
      </div>

      <Card flush>
        {clientId && (
          <div className="prd-filter-note">
            <span>
              Solo las licencias de <strong>{clientName ?? 'un cliente'}</strong>
            </span>
            <Button
              variant="ghost"
              size="sm"
              icon={X}
              onClick={() => {
                setPage(1);
                setSearchParams({}, { replace: true });
              }}
            >
              Quitar filtro
            </Button>
          </div>
        )}
        <div className="prd-filters prd-filters--two">
          <Input
            icon={Search}
            placeholder="Buscar por cliente o tenant"
            value={search}
            onChange={(event) => {
              setPage(1);
              setSearch(event.target.value);
            }}
            aria-label="Buscar licencias"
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
        </div>
        <DataTable
          caption="Licencias"
          columns={columns}
          rows={result.rows}
          loading={result.loading}
          skeletonRows={4}
          pagination={result.meta}
          onPageChange={setPage}
          onRowClick={(l) => navigate(`/products/licenses/${l.id}`)}
          empty={{
            icon: BadgeCheck,
            title: hasFilters ? 'No hay licencias con esos filtros' : view === 'open' ? 'Aún no hay licencias' : 'No hay licencias en esta vista',
            description:
              !hasFilters && view === 'open' && canManage
                ? 'Activa una prueba o un plan pago para cada cliente de una instalación: las pagas crean su contrato y su cobro mensual.'
                : undefined,
          }}
        />
      </Card>

      {canManage && (
        <ActivateLicenseModal
          open={activating}
          defaults={{ productId }}
          onClose={() => setActivating(false)}
          onActivated={(license) => {
            setActivating(false);
            navigate(`/products/licenses/${license.id}`);
          }}
        />
      )}
    </>
  );
}
