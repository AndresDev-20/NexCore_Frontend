import { Activity, AlertTriangle, ArrowDownLeft, ArrowUpRight, FileText, Info, Receipt, RefreshCw, TrendingUp, User, Wallet } from 'lucide-react';
import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { getAccountBalances, getFinanceSummary } from '../../../api/finance.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Input } from '../../../components/Form/Input';
import { KpiCard } from '../../../components/KpiCard/KpiCard';
import { Segmented } from '../../../components/Segmented/Segmented';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { accountType, isNegative, isZero } from '../finance-labels';
import { PERIOD_PRESETS, periodRange } from '../finance-period';
import { ReportLinks } from '../../reports/components/ReportLinks';

const PERIOD_KEY = 'nexcore.finance.period';

// Recharts pesa: se descarga solo al abrir el resumen (chunk aparte).
const MonthlyBars = lazy(() => import('../components/FinanceCharts').then((m) => ({ default: m.MonthlyBars })));

function readPreset() {
  try {
    const saved = localStorage.getItem(PERIOD_KEY);
    return PERIOD_PRESETS.some((p) => p.value === saved && saved !== 'custom') ? saved : 'month';
  } catch {
    return 'month';
  }
}

/** Resumen financiero del período: indicadores, gráficas, pendientes y saldos. */
/** «Recibido − pagado − retiros», más lo que salió hacia NexCoffe o entró por ventas de café. */
function coffeeHint(out, sales, money) {
  const parts = ['Recibido − pagado − retiros'];
  if (out && out !== '0.00') parts.push(`− ${money(out)} a NexCoffe`);
  if (sales && sales !== '0.00') parts.push(`+ ${money(sales)} de ventas de café`);
  return parts.join(' ');
}

export function FinanceSummaryPage() {
  const { user: me } = useAuth();
  const today = todayIn(me.company?.timezone);

  const [preset, setPreset] = useState(readPreset);
  const [custom, setCustom] = useState(() => periodRange('month', today));
  const range = useMemo(() => (preset === 'custom' ? custom : periodRange(preset, today)), [preset, custom, today]);
  const customError = preset === 'custom' && custom.dateFrom && custom.dateTo && custom.dateFrom > custom.dateTo
    ? 'La fecha inicial no puede ser posterior a la final'
    : null;

  const invalidRange = !range.dateFrom || !range.dateTo || Boolean(customError);
  const [refreshKey, setRefreshKey] = useState(0);
  const requestKey = `${range.dateFrom}|${range.dateTo}|${refreshKey}`;
  // `key` dice a qué consulta corresponde lo mostrado: si no coincide, se está cargando.
  const [state, setState] = useState({ key: null, summary: null, balances: null, error: null });

  useEffect(() => {
    try {
      if (preset !== 'custom') localStorage.setItem(PERIOD_KEY, preset);
    } catch {
      /* el navegador no permite guardar: se usa el mes en curso */
    }
  }, [preset]);

  useEffect(() => {
    if (invalidRange) return undefined;
    let active = true;
    Promise.all([getFinanceSummary(range), getAccountBalances({ date: range.dateTo })])
      .then(([summary, balances]) => active && setState({ key: requestKey, summary, balances, error: null }))
      .catch((error) => active && setState({ key: requestKey, summary: null, balances: null, error: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [range, invalidRange, requestKey]);

  const loading = state.key !== requestKey;
  const { summary, balances } = state;
  const error = loading ? null : state.error;
  const currency = summary?.baseCurrency ?? me.company?.baseCurrency ?? 'COP';
  const money = (value) => formatMoney(value, currency);

  return (
    <>
      <div className="finance-toolbar">
        <div className="finance-toolbar__period">
          <Segmented label="Período" options={PERIOD_PRESETS} value={preset} onChange={setPreset} />
        </div>
        {preset === 'custom' ? (
          <div className="finance-toolbar__dates">
            <Input
              type="date"
              label="Desde"
              value={custom.dateFrom}
              max={today}
              onChange={(e) => setCustom((c) => ({ ...c, dateFrom: e.target.value }))}
              error={customError}
            />
            <Input type="date" label="Hasta" value={custom.dateTo} max={today} onChange={(e) => setCustom((c) => ({ ...c, dateTo: e.target.value }))} />
          </div>
        ) : (
          <p className="finance-toolbar__range">
            {formatDateOnly(range.dateFrom)} — {formatDateOnly(range.dateTo)}
          </p>
        )}
      </div>

      {!invalidRange && (
        <ReportLinks
          links={[
            { key: 'income', label: 'Ingresos', params: range },
            { key: 'expenses', label: 'Gastos', params: range },
            { key: 'cashflow', label: 'Flujo de caja', params: range },
            { key: 'receivables-aging', label: 'Cartera por cobrar' },
            { key: 'payables-aging', label: 'Cuentas por pagar' },
          ]}
        />
      )}

      {invalidRange ? (
        <Alert tone="warning" title="Elige un período válido">
          Indica las dos fechas, con la inicial antes de la final, para ver el resumen.
        </Alert>
      ) : error ? (
        <Alert tone="danger" title="No se pudo cargar el resumen">
          {error}{' '}
          <Button variant="ghost" size="sm" icon={RefreshCw} onClick={() => setRefreshKey((k) => k + 1)}>
            Reintentar
          </Button>
        </Alert>
      ) : (
        <>
          <section className="finance-kpis" aria-label="Indicadores del período">
            <div className="finance-kpis__group">
              <p className="finance-kpis__heading">Facturado, causado y utilidad</p>
              <div className="finance-kpis__grid">
                <KpiCard label="Facturado" icon={FileText} loading={loading} value={summary && money(summary.invoiced.subtotal)}
                  hint={summary ? `${summary.invoiced.documents} cuenta${summary.invoiced.documents === 1 ? '' : 's'} por cobrar · sin IVA` : 'Sin IVA'} />
                <KpiCard label="Causado" icon={Receipt} tone="warning" loading={loading} value={summary && money(summary.incurred.subtotal)}
                  hint={summary ? `${summary.incurred.documents} cuenta${summary.incurred.documents === 1 ? '' : 's'} por pagar · sin IVA` : 'Sin IVA'} />
                <KpiCard label="Utilidad" icon={TrendingUp} tone={summary && isNegative(summary.profit) ? 'danger' : 'success'} loading={loading}
                  value={summary && money(summary.profit)} hint={summary?.collected ? `Cobrado ${money(summary.collected)} − pagado ${money(summary.spent)}, sin IVA. No es dinero disponible` : 'Cobrado − pagado, sin IVA'} />
              </div>
            </div>
            <div className="finance-kpis__group">
              <p className="finance-kpis__heading">El dinero que se movió</p>
              <div className="finance-kpis__grid finance-kpis__grid--four">
                <KpiCard label="Recibido" icon={ArrowDownLeft} tone="success" loading={loading} value={summary && money(summary.received)} hint="Entró de clientes" />
                <KpiCard label="Pagado" icon={ArrowUpRight} tone="warning" loading={loading} value={summary && money(summary.paid)} hint="Salió a proveedores" />
                <KpiCard label="Retiros personales" icon={User} tone="primary" loading={loading} value={summary && money(summary.withdrawals)} hint="Gastos personales del dueño. No bajan la utilidad" />
                <KpiCard label="Flujo de caja" icon={Activity} tone={summary && isNegative(summary.netCashFlow) ? 'danger' : 'primary'} loading={loading}
                  value={summary && money(summary.netCashFlow)}
                  hint={summary ? coffeeHint(summary.coffeeInvestments, summary.coffeeSales, money) : undefined} />
              </div>
            </div>
          </section>

          <Card title="Evolución mensual" subtitle={`En ${currency}, a la tasa de cada documento o pago`}>
            {loading || !summary ? (
              <div className="finance-charts">
                <Skeleton height="260px" />
                <Skeleton height="260px" />
              </div>
            ) : (
              <Suspense fallback={<div className="finance-charts"><Skeleton height="260px" /><Skeleton height="260px" /></div>}>
              <div className="finance-charts">
                <MonthlyBars
                  title="Facturado vs. causado"
                  description="Lo emitido, sin IVA"
                  months={summary.months}
                  currency={currency}
                  series={[
                    { key: 'invoiced', label: 'Facturado', color: 'var(--color-primary)' },
                    { key: 'incurred', label: 'Causado', color: 'var(--color-steel)' },
                  ]}
                />
                <MonthlyBars
                  title="Recibido vs. pagado"
                  description="El dinero que realmente se movió"
                  months={summary.months}
                  currency={currency}
                  series={[
                    { key: 'received', label: 'Recibido', color: 'var(--color-accent)' },
                    { key: 'paid', label: 'Pagado', color: 'var(--color-warning)' },
                  ]}
                />
              </div>
              </Suspense>
            )}
          </Card>

          <div className="finance-split">
            <PendingCard
              title="Por cobrar"
              subtitle="Lo que hoy le deben a Nexoon"
              data={summary?.receivables}
              loading={loading}
              money={money}
              emptyText="Ningún cliente tiene saldo pendiente."
            />
            <PendingCard
              title="Por pagar"
              subtitle="Lo que hoy debe Nexoon"
              data={summary?.payables}
              loading={loading}
              money={money}
              emptyText="No hay cuentas por pagar pendientes."
            />
          </div>

          {summary && !loading && <WithholdingsNote withholdings={summary.withholdings} money={money} />}

          <AccountsCard balances={balances} loading={loading} />

          <p className="finance-disclaimer">
            Control gerencial interno de Nexoon: no reemplaza la contabilidad oficial ni la facturación electrónica.
          </p>
        </>
      )}
    </>
  );
}

/** Retenciones del período (solo las que existen). */
function WithholdingsNote({ withholdings, money }) {
  const parts = [
    !isZero(withholdings.byClients) && (
      <span key="by">te retuvieron <strong className="tabular-nums">{money(withholdings.byClients)}</strong></span>
    ),
    !isZero(withholdings.toVendors) && (
      <span key="to">retuviste <strong className="tabular-nums">{money(withholdings.toVendors)}</strong> a proveedores</span>
    ),
  ].filter(Boolean);
  if (!parts.length) return null;
  return (
    <p className="finance-note">
      <Info aria-hidden="true" />
      <span>
        Retenciones en el período: {parts[0]}
        {parts[1] && <> y {parts[1]}</>}.
      </span>
    </p>
  );
}

function PendingCard({ title, subtitle, data, loading, money, emptyText }) {
  return (
    <Card title={title} subtitle={subtitle} className="finance-pending">
      {loading || !data ? (
        <Skeleton height="64px" />
      ) : data.documents === 0 ? (
        <p className="finance-pending__empty">{emptyText}</p>
      ) : (
        <div className="finance-pending__body">
          <p className="finance-pending__amount tabular-nums">{money(data.balance)}</p>
          <p className="finance-pending__meta">
            {data.documents} documento{data.documents === 1 ? '' : 's'} abierto{data.documents === 1 ? '' : 's'}
          </p>
          {data.overdueDocuments > 0 && (
            <p className="finance-pending__overdue">
              <AlertTriangle aria-hidden="true" />
              <span>
                <strong className="tabular-nums">{money(data.overdue)}</strong> vencido en {data.overdueDocuments} documento{data.overdueDocuments === 1 ? '' : 's'}
              </span>
            </p>
          )}
        </div>
      )}
    </Card>
  );
}

function AccountsCard({ balances, loading }) {
  return (
    <Card
      title="Saldos de las cuentas"
      subtitle={balances ? `Al cierre del ${formatDateOnly(balances.date)}` : 'Bancos, caja y billeteras'}
      flush
    >
      {loading || !balances ? (
        <div className="finance-accounts__loading">
          <Skeleton height="56px" />
          <Skeleton height="56px" />
        </div>
      ) : balances.accounts.length === 0 ? (
        <EmptyState icon={Wallet} title="Aún no hay cuentas" description="Las cuentas de banco, caja y billeteras se registran en la pestaña Cuentas." />
      ) : (
        <>
          <ul className="finance-accounts">
            {balances.accounts.map((account) => {
              const { label, icon: Icon } = accountType(account.type);
              return (
                <li key={account.id} className="finance-accounts__item">
                  <span className="finance-accounts__icon" aria-hidden="true">
                    <Icon />
                  </span>
                  <span className="finance-accounts__name">
                    {account.name}
                    <span className="finance-accounts__type">
                      {label}
                      {account.accountLast4 ? ` · ****${account.accountLast4}` : ''}
                    </span>
                  </span>
                  <span className={`finance-accounts__balance tabular-nums${isNegative(account.balance) ? ' finance-accounts__balance--negative' : ''}`}>
                    {account.balance === null ? 'Sin saldo aún' : formatMoney(account.balance, account.currencyCode)}
                  </span>
                </li>
              );
            })}
          </ul>
          <footer className="finance-accounts__totals">
            {balances.totalsByCurrency.map((total) => (
              <span key={total.currencyCode} className="finance-accounts__total">
                Total {total.currencyCode}
                <strong className={`tabular-nums${isNegative(total.balance) ? ' finance-accounts__balance--negative' : ''}`}>
                  {formatMoney(total.balance, total.currencyCode)}
                </strong>
              </span>
            ))}
          </footer>
        </>
      )}
    </Card>
  );
}
