/**
 * Qué gráfica acompaña a cada reporte (Fase 28, tarea 28.3). La tabla es
 * genérica; la gráfica es una lectura elegida por reporte y agrupación.
 * Un reporte sin gráfica definida (p. ej. uno nuevo) muestra solo la tabla.
 *
 * Tipos:
 * - months:  barras por mes de una o dos medidas (apiladas o lado a lado).
 * - ranking: barras horizontales de una medida, de mayor a menor (las negativas
 *            en otro color), los primeros N.
 * - buckets: los tramos de la cartera por edades.
 */
import { addDecimal } from '../../utils/decimal';

const BUCKETS = ['current', 'd1_30', 'd31_60', 'd61_90', 'd90_plus'];

const label = (report, key) => report.columns.find((c) => c.key === key)?.label ?? key;
const unitOf = (report, key) => (report.columns.find((c) => c.key === key)?.type === 'money' ? 'money' : 'number');

function months(report, keys, { stacked = false, title }) {
  return { kind: 'months', title, stacked, unit: unitOf(report, keys[0]), series: keys.map((key) => ({ key, label: label(report, key) })) };
}

function ranking(report, key, { title, signed = false, limit = 12 }) {
  return { kind: 'ranking', title, measure: { key, label: label(report, key) }, unit: unitOf(report, key), signed, limit };
}

/** Saldo por tramo: del total por tercero o sumando las cuentas por su tramo. */
function buckets(report) {
  if (report.appliedFilters.groupBy === 'document') {
    const byLabel = new Map();
    for (const row of report.rows) byLabel.set(row.bucket, addDecimal(byLabel.get(row.bucket) ?? '0.00', row.balanceBase));
    const order = ['Al día', '1–30 días', '31–60 días', '61–90 días', 'Más de 90 días'];
    return { kind: 'buckets', title: 'Saldo por tramo de vencimiento', items: order.map((name) => ({ name, amount: byLabel.get(name) ?? '0.00' })) };
  }
  if (!report.totals) return null;
  return {
    kind: 'buckets',
    title: 'Saldo por tramo de vencimiento',
    items: BUCKETS.map((key) => ({ name: label(report, key), amount: report.totals[key] ?? '0.00' })),
  };
}

/** Gráfica del reporte según su clave y agrupación, o null. */
export function chartSpec(report) {
  const groupBy = report.appliedFilters?.groupBy;
  switch (report.key) {
    case 'income':
      return groupBy === 'month' ? months(report, ['amount', 'money'], { title: 'Facturado y recibido por mes' }) : ranking(report, 'amount', { title: 'Facturado (sin IVA)' });
    case 'expenses':
      return groupBy === 'month' ? months(report, ['amount', 'money'], { title: 'Causado y pagado por mes' }) : ranking(report, 'amount', { title: 'Causado (sin IVA)' });
    case 'cashflow':
      return groupBy === 'month' ? months(report, ['received', 'paid'], { title: 'Dinero que entró y salió por mes' }) : null; // por cuenta: monedas distintas
    case 'receivables-aging':
    case 'payables-aging':
      return buckets(report);
    case 'project-profitability':
    case 'client-profitability':
      return ranking(report, 'margin', { title: 'Utilidad (en otro color, las pérdidas)', signed: true, limit: 15 });
    case 'infrastructure-costs':
      return groupBy === 'project' ? ranking(report, 'amount', { title: 'Costo de servidores asignado' }) : ranking(report, 'real', { title: 'Costo real por servidor' });
    case 'recurring-services':
      return ranking(report, 'mrrBase', { title: 'MRR en moneda base' });
    case 'productivity':
      return groupBy === 'month'
        ? months(report, ['billableHours', 'nonBillableHours'], { stacked: true, title: 'Horas facturables y no facturables por mes' })
        : ranking(report, 'hours', { title: 'Horas registradas' });
    default:
      return null;
  }
}
