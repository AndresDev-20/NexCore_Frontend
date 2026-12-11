import {
  ArrowDownLeft, ArrowUpRight, Building2, FileText, HandCoins, Landmark, Percent, Receipt, Repeat, Server, TrendingUp, User, Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../components/Alert/Alert';
import { KpiCard } from '../../../components/KpiCard/KpiCard';
import { useAuth } from '../../../hooks/useAuth';
import { formatMoney, formatNumber } from '../../../utils/format';
import { joinParts, plural } from '../dashboard-labels';
import { isBelowZero, isPositive, marginText, marginTrend, moneyTrend, periodText } from '../dashboard-money';

/** Tarjeta que lleva al módulo de origen (o una tarjeta simple si no hay destino). */
function LinkedKpi({ to, title, ...props }) {
  if (!to) return <KpiCard {...props} />;
  return (
    <Link to={to} className="dash-kpi-link" aria-label={title}>
      <KpiCard {...props} />
    </Link>
  );
}

/**
 * Rejilla de importes. Cinco tarjetas van en 3 + 2 (no 4 + 1); en pantallas
 * medianas, de a dos; en el celular, una columna (ver Dashboard.css).
 */
function KpiGrid({ children, count }) {
  return (
    <div className="dash-kpis dash-kpis--money" style={{ '--dash-cols': count === 5 ? 3 : count }} data-count={count}>
      {children}
    </div>
  );
}

function SectionHeader({ id, title, subtitle }) {
  return (
    <div className="dash-section__header">
      <h2 id={id} className="dash-section__title">
        {title}
      </h2>
      {subtitle && <p className="dash-section__subtitle">{subtitle}</p>}
    </div>
  );
}

/* ----------------------------- el mes en curso ----------------------------- */

/** Facturado, causado, utilidad y margen; recibido, pagado, retiros y flujo neto, frente al mes anterior. */
export function MonthFinanceKpis({ finance }) {
  const currency = finance.baseCurrency;
  const money = (value) => formatMoney(value, currency);
  const { invoiced, incurred, profit, margin, received, paid, withdrawals, netCashFlow } = finance;
  const previous = `vs. ${periodText(finance.previousPeriod)}`;

  return (
    <section className="dash-section" aria-labelledby="dash-month-title">
      <SectionHeader
        id="dash-month-title"
        title="Finanzas del mes"
        subtitle={`${periodText(finance.period)}, comparado con los mismos días del mes anterior · en ${currency}`}
      />
      <div className="dash-groups">
        <div className="dash-group">
          <p className="dash-group__heading">Facturado, causado y utilidad · sin IVA</p>
          <KpiGrid count={4}>
            <LinkedKpi to="/finance/receivables" title="Ver cuentas por cobrar" label="Facturado" icon={FileText}
              value={money(invoiced.current)} trend={moneyTrend(invoiced.current, invoiced.previous, currency)} hint={previous} />
            <LinkedKpi to="/finance/payables" title="Ver cuentas por pagar" label="Causado" icon={Receipt} tone="warning"
              value={money(incurred.current)} trend={moneyTrend(incurred.current, incurred.previous, currency, { goodWhenUp: false })} hint={previous} />
            <LinkedKpi to="/finance" title="Ver resumen financiero" label="Utilidad" icon={TrendingUp}
              tone={isBelowZero(profit.current) ? 'danger' : 'success'}
              value={money(profit.current)} trend={moneyTrend(profit.current, profit.previous, currency)} hint={finance.collected ? `Cobrado ${formatMoney(finance.collected.current, currency, { compact: true })} − pagado ${formatMoney(finance.spent.current, currency, { compact: true })}. No es dinero disponible` : 'Cobrado − pagado. No es dinero disponible'} />
            <LinkedKpi to="/finance" title="Ver resumen financiero" label="Margen" icon={Percent}
              tone={margin.current === null ? 'neutral' : isBelowZero(margin.current, 4) ? 'danger' : 'success'}
              value={marginText(margin.current)} trend={marginTrend(margin.current, margin.previous) ?? undefined}
              hint={margin.current === null ? 'Sin cobros este mes' : 'Utilidad ÷ lo cobrado'} />
          </KpiGrid>
        </div>
        <div className="dash-group">
          <p className="dash-group__heading">El dinero que se movió</p>
          <KpiGrid count={withdrawals ? 4 : 3}>
            <LinkedKpi to="/finance/payments" title="Ver pagos" label="Recibido" icon={ArrowDownLeft} tone="success"
              value={money(received.current)} trend={moneyTrend(received.current, received.previous, currency)} hint="Entró de clientes" />
            <LinkedKpi to="/finance/payments" title="Ver pagos" label="Pagado" icon={ArrowUpRight} tone="warning"
              value={money(paid.current)} trend={moneyTrend(paid.current, paid.previous, currency, { goodWhenUp: false })} hint="Salió a proveedores" />
            {withdrawals && (
              <LinkedKpi to="/finance/expenses" title="Ver gastos" label="Retiros personales" icon={User}
                value={money(withdrawals.current)} trend={moneyTrend(withdrawals.current, withdrawals.previous, currency, { goodWhenUp: false })}
                hint="Gastos personales del dueño. No bajan la utilidad" />
            )}
            <LinkedKpi to="/finance" title="Ver resumen financiero" label="Flujo neto" icon={Wallet}
              tone={isBelowZero(netCashFlow.current) ? 'danger' : 'primary'}
              value={money(netCashFlow.current)} trend={moneyTrend(netCashFlow.current, netCashFlow.previous, currency)} hint={`${withdrawals ? 'Recibido − pagado − retiros' : 'Recibido − pagado'}${finance.coffeeInvestments && finance.coffeeInvestments.current !== '0.00' ? ` − ${formatMoney(finance.coffeeInvestments.current, currency, { compact: true })} a NexCoffe` : ''}${finance.coffeeSales && finance.coffeeSales.current !== '0.00' ? ` + ${formatMoney(finance.coffeeSales.current, currency, { compact: true })} de café` : ''}`} />
          </KpiGrid>
        </div>
      </div>
    </section>
  );
}

/* --------------------------- cartera, caja y costos --------------------------- */

function openDocumentsHint(documents, overdueDocuments, overdue, currency) {
  if (!documents) return 'Sin cuentas abiertas';
  return joinParts([
    plural(documents, 'cuenta abierta', 'cuentas abiertas'),
    overdueDocuments ? `${plural(overdueDocuments, 'vencida')} por ${formatMoney(overdue, currency, { compact: true })}` : 'ninguna vencida',
  ]);
}

/** Montos por moneda distintos de la base: «USD 2.000,00 · EUR 150,00». */
function foreignAmounts(byCurrency, base, field = 'amount') {
  return byCurrency.filter((row) => row.currencyCode !== base).map((row) => formatMoney(row[field], row.currencyCode)).join(' · ');
}

/** Por cobrar, por pagar, dinero en cuentas, costo operativo e infraestructura fija. */
export function PositionKpis({ finance }) {
  const currency = finance.baseCurrency;
  const { receivables, payables, cash, operatingCosts } = finance;
  const infrastructure = operatingCosts.infrastructureMonthly;
  const notEstimated = infrastructure ? infrastructure.notEstimated.servers + infrastructure.notEstimated.domains + infrastructure.notEstimated.services : 0;
  const foreignCash = foreignAmounts(cash.byCurrency, currency);

  return (
    <section className="dash-section" aria-labelledby="dash-position-title">
      <SectionHeader id="dash-position-title" title="Cartera, caja y costos" subtitle={`Saldos a hoy y costo operativo del mes · en ${currency}`} />
      <KpiGrid count={infrastructure ? 5 : 4}>
        <LinkedKpi to="/finance/receivables" title="Ver cuentas por cobrar" label="Por cobrar" icon={HandCoins}
          tone={receivables.overdueDocuments ? 'danger' : 'primary'} value={formatMoney(receivables.balance, currency)}
          hint={openDocumentsHint(receivables.documents, receivables.overdueDocuments, receivables.overdue, currency)} />
        <LinkedKpi to="/finance/payables" title="Ver cuentas por pagar" label="Por pagar" icon={Receipt}
          tone={payables.overdueDocuments ? 'warning' : 'neutral'} value={formatMoney(payables.balance, currency)}
          hint={openDocumentsHint(payables.documents, payables.overdueDocuments, payables.overdue, currency)} />
        <LinkedKpi to="/finance/accounts" title="Ver cuentas" label="Dinero en cuentas" icon={Landmark}
          tone={isBelowZero(cash.totalBase) ? 'danger' : 'success'} value={formatMoney(cash.totalBase, currency)}
          hint={joinParts([
            foreignCash ? `Incluye ${foreignCash} a la tasa de hoy` : 'Saldo de todas las cuentas activas',
            cash.missingRates.length ? `sin tasa: ${cash.missingRates.join(', ')} (no se suma)` : null,
          ])} />
        <LinkedKpi to="/finance/payables" title="Ver cuentas por pagar" label="Costo operativo del mes" icon={Building2} tone="warning"
          value={formatMoney(operatingCosts.total, currency)}
          hint={`Proyectos ${formatMoney(operatingCosts.projects, currency, { compact: true })} · Generales ${formatMoney(operatingCosts.general, currency, { compact: true })}`} />
        {infrastructure && (
          <LinkedKpi to="/infrastructure/costs" title="Ver costos de infraestructura" label="Infraestructura fija" icon={Server} tone="neutral"
            value={`${formatMoney(infrastructure.totalBase, currency)} / mes`}
            hint={joinParts([
              infrastructure.byCurrency.length ? 'Lo contratado, en equivalente mensual' : 'Sin precios contratados registrados',
              infrastructure.missingRates.length ? `sin tasa: ${infrastructure.missingRates.join(', ')}` : null,
              notEstimated ? `${plural(notEstimated, 'servicio')} sin precio` : null,
            ])} />
        )}
      </KpiGrid>
    </section>
  );
}

/* --------------------------- ingresos recurrentes --------------------------- */

/** MRR y ARR de los servicios vigentes (dashboard.financial o contracts.read). */
export function RecurringKpis({ recurring }) {
  const currency = recurring.baseCurrency;
  const services = recurring.byCurrency.reduce((sum, row) => sum + row.services, 0);
  const foreign = foreignAmounts(recurring.byCurrency, currency, 'mrr');
  return (
    <section className="dash-section" aria-labelledby="dash-recurring-title">
      <SectionHeader id="dash-recurring-title" title="Ingresos recurrentes" subtitle={`Servicios vigentes hoy · en ${currency}`} />
      <KpiGrid count={2}>
        <LinkedKpi to="/contracts" title="Ver contratos" label="MRR" icon={Repeat} tone={isPositive(recurring.mrr) ? 'success' : 'neutral'}
          value={formatMoney(recurring.mrr, currency)}
          hint={joinParts([`Ingreso recurrente mensual de ${plural(services, 'servicio')}`, foreign ? `incluye ${foreign}` : null])} />
        <LinkedKpi to="/contracts" title="Ver contratos" label="ARR" icon={Repeat} tone="primary" value={formatMoney(recurring.arr, currency)}
          hint={`MRR × 12 · ${formatNumber(recurring.byCurrency.length)} moneda${recurring.byCurrency.length === 1 ? '' : 's'}`} />
      </KpiGrid>
    </section>
  );
}

/* ----------------------------- monedas sin tasa ----------------------------- */

/** Aviso si alguna moneda no tiene tasa vigente: esos montos no entran a los totales. */
export function MissingRatesAlert({ finance, recurring }) {
  const { can } = useAuth();
  const missing = [
    ...new Set([
      ...(finance?.cash.missingRates ?? []),
      ...(finance?.operatingCosts.infrastructureMonthly?.missingRates ?? []),
      ...(recurring?.missingRates ?? []),
    ]),
  ].sort();
  if (!missing.length) return null;
  const base = finance?.baseCurrency ?? recurring?.baseCurrency;
  return (
    <Alert tone="warning" title={`Falta la tasa de cambio de ${missing.join(', ')}`}>
      Los montos en {missing.length === 1 ? 'esa moneda' : 'esas monedas'} no se suman a los totales en {base}.{' '}
      {can('settings.read') ? <Link to="/settings/currencies">Registrar la tasa</Link> : 'Pide a un administrador que registre la tasa.'}
    </Alert>
  );
}
