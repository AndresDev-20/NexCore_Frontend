import { ArrowDownLeft, ArrowUpRight, Search, Wallet, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { listPayments } from '../../../api/finance.api';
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
import { compareDecimal } from '../../../utils/decimal';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { PaymentFormModal } from '../components/PaymentFormModal';
import { PAYMENT_DIRECTIONS, PAYMENT_STATUSES } from '../finance-documents';
import { useFinanceLookups } from '../hooks/useFinanceLookups';
import { FilterBar } from '../../../components/FilterPanel/FilterPanel';

const PAGE_SIZE = 15;

const DIRECTION_VIEWS = [
  { value: '', label: 'Todos' },
  { value: 'incoming', label: 'Recibos' },
  { value: 'outgoing', label: 'Egresos' },
];

const STATUS_VIEWS = [
  { value: 'confirmed', label: 'Confirmados' },
  { value: 'unapplied', label: 'Con saldo a favor' },
  { value: 'draft', label: 'Borradores' },
  { value: 'void', label: 'Anulados' },
  { value: '', label: 'Todos los estados' },
];

/** Pagos: recibos (dinero que entra de clientes) y egresos (sale a proveedores). */
export function PaymentsPage() {
  const { can } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { lookups } = useFinanceLookups();
  const canCreate = can('finance.create');

  // Desde la ficha del cliente: /finance/payments?clientId=… (o vendorId).
  const [searchParams, setSearchParams] = useSearchParams();
  const partyFilter = searchParams.get('clientId') ? { clientId: searchParams.get('clientId') } : searchParams.get('vendorId') ? { vendorId: searchParams.get('vendorId') } : null;
  const partyKey = partyFilter ? Object.values(partyFilter)[0] : '';
  const [direction, setDirection] = useState('');
  const [status, setStatus] = useState('confirmed');
  const [accountId, setAccountId] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ rows: [], meta: null, loading: true });
  const [formDirection, setFormDirection] = useState(null);

  useEffect(() => {
    let active = true;
    const params = { page, limit: PAGE_SIZE };
    if (direction) params.direction = direction;
    if (status === 'unapplied') params.withUnapplied = true;
    else if (status) params.status = status;
    if (accountId) params.financialAccountId = accountId;
    if (debouncedSearch) params.search = debouncedSearch;
    if (partyKey) params[searchParams.get('clientId') ? 'clientId' : 'vendorId'] = partyKey;
    listPayments(params)
      .then(({ rows, meta }) => active && setResult({ rows, meta, loading: false }))
      .catch((error) => {
        if (!active) return;
        setResult({ rows: [], meta: null, loading: false });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar los pagos' });
      });
    return () => {
      active = false;
    };
  }, [direction, status, accountId, debouncedSearch, page, partyKey, searchParams, toast]);

  const resetPage = (setter) => (value) => {
    setPage(1);
    setter(value);
  };

  const columns = [
    {
      key: 'code',
      header: 'Pago',
      render: (p) => (
        <span className="finance-movement">
          <span className={`finance-movement__icon finance-movement__icon--${p.direction === 'incoming' ? 'in' : 'out'}`} aria-hidden="true">
            {p.direction === 'incoming' ? <ArrowDownLeft /> : <ArrowUpRight />}
          </span>
          <span className="finance-cell">
            <span className="finance-cell__main">{p.code ? <span className="finance-code">{p.code}</span> : 'Borrador'}</span>
            <span className="finance-cell__meta">{PAYMENT_DIRECTIONS[p.direction].label}</span>
          </span>
        </span>
      ),
    },
    { key: 'date', header: 'Fecha', render: (p) => <span className="tabular-nums">{formatDateOnly(p.paymentDate)}</span> },
    {
      key: 'party',
      header: 'Tercero',
      render: (p) => (
        <span className="finance-cell">
          <span className="finance-cell__main">{(p.client ?? p.vendor)?.name}</span>
          {p.reference && <span className="finance-cell__meta finance-cell__clamp">{p.reference}</span>}
        </span>
      ),
    },
    { key: 'account', header: 'Cuenta', render: (p) => p.account?.name },
    {
      key: 'amount',
      header: 'Monto',
      align: 'right',
      render: (p) => (
        <span className="finance-cell finance-cell--end">
          <span className={`finance-cell__main tabular-nums finance-amount--${p.direction === 'incoming' ? 'in' : 'out'}`}>{formatMoney(p.amount, p.currencyCode)}</span>
          {p.status === 'confirmed' && compareDecimal(p.unapplied, '0') > 0 && (
            <span className="finance-cell__meta tabular-nums">Saldo a favor {formatMoney(p.unapplied, p.currencyCode)}</span>
          )}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Estado',
      render: (p) => (
        <Badge tone={PAYMENT_STATUSES[p.status].tone} dot>
          {PAYMENT_STATUSES[p.status].label}
        </Badge>
      ),
    },
  ];

  return (
    <>
      <div className="finance-toolbar">
        <div className="finance-toolbar__period">
          <Segmented label="Tipo de pago" options={DIRECTION_VIEWS} value={direction} onChange={resetPage(setDirection)} />
        </div>
        {canCreate && (
          <div className="finance-toolbar__actions">
            <Button variant="secondary" icon={ArrowUpRight} onClick={() => setFormDirection('outgoing')} disabled={!lookups}>
              Registrar egreso
            </Button>
            <Button icon={ArrowDownLeft} onClick={() => setFormDirection('incoming')} disabled={!lookups}>
              Registrar recibo
            </Button>
          </div>
        )}
      </div>

      {partyFilter && (
        <p className="finance-note">
          Solo los pagos de {(lookups?.[partyFilter.clientId ? 'clients' : 'vendors'] ?? []).find((p) => p.id === partyKey)?.name ?? 'este tercero'}.
          <Button variant="ghost" size="sm" icon={X} onClick={() => setSearchParams({})}>
            Quitar filtro
          </Button>
        </p>
      )}

      <Card flush>
        <FilterBar className="finance-filters finance-filters--three" activeCount={[status !== 'confirmed', accountId].filter(Boolean).length}>
          <Input
            icon={Search}
            placeholder="Buscar por código, referencia o notas"
            value={search}
            onChange={(event) => resetPage(setSearch)(event.target.value)}
            aria-label="Buscar pagos"
          />
          <Select aria-label="Filtrar por estado" value={status} onChange={(e) => resetPage(setStatus)(e.target.value)} options={STATUS_VIEWS} />
          <Select
            aria-label="Filtrar por cuenta"
            value={accountId}
            onChange={(e) => resetPage(setAccountId)(e.target.value)}
            options={[{ value: '', label: 'Toda cuenta' }, ...(lookups?.accounts ?? []).map((a) => ({ value: a.id, label: `${a.name} · ${a.currencyCode}` }))]}
          />
        </FilterBar>
        <DataTable
          caption="Pagos"
          columns={columns}
          rows={result.rows}
          loading={result.loading}
          skeletonRows={6}
          pagination={result.meta}
          onPageChange={setPage}
          onRowClick={(p) => navigate(`/finance/payments/${p.id}`)}
          empty={{
            icon: Wallet,
            title: debouncedSearch || accountId ? 'No hay pagos con esos filtros' : 'No hay pagos en esta vista',
            description: canCreate && !debouncedSearch ? 'Registra el dinero que entra (recibos) o sale (egresos) de tus cuentas.' : undefined,
          }}
        />
      </Card>

      <PaymentFormModal
        state={formDirection ? { mode: 'create', direction: formDirection } : null}
        lookups={lookups}
        onClose={() => setFormDirection(null)}
        onSaved={(payment) => {
          setFormDirection(null);
          navigate(`/finance/payments/${payment.id}`);
        }}
      />
    </>
  );
}
