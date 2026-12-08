import { addDays } from '../../utils/dates';

/** Períodos rápidos del Resumen financiero. */
export const PERIOD_PRESETS = [
  { value: 'month', label: 'Este mes' },
  { value: 'lastMonth', label: 'Mes anterior' },
  { value: 'quarter', label: 'Trimestre' },
  { value: 'year', label: 'Año' },
  { value: 'custom', label: 'Personalizado' },
];

const firstOfMonth = (date) => `${date.slice(0, 7)}-01`;

/** Último día del mes de `date` (AAAA-MM-DD). */
function lastOfMonth(date) {
  const [y, m] = date.split('-').map(Number);
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
  return addDays(next, -1);
}

/**
 * Rango { dateFrom, dateTo } de un período rápido, hasta hoy (no se muestran
 * fechas futuras: todavía no tienen pagos).
 */
export function periodRange(preset, today) {
  const [y, m] = today.split('-').map(Number);
  switch (preset) {
    case 'lastMonth': {
      const previous = addDays(firstOfMonth(today), -1);
      return { dateFrom: firstOfMonth(previous), dateTo: lastOfMonth(previous) };
    }
    case 'quarter': {
      const startMonth = Math.floor((m - 1) / 3) * 3 + 1;
      return { dateFrom: `${y}-${String(startMonth).padStart(2, '0')}-01`, dateTo: today };
    }
    case 'year':
      return { dateFrom: `${y}-01-01`, dateTo: today };
    case 'month':
    default:
      return { dateFrom: firstOfMonth(today), dateTo: today };
  }
}

const monthFormatter = new Intl.DateTimeFormat('es-CO', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const shortMonthFormatter = new Intl.DateTimeFormat('es-CO', { month: 'short', timeZone: 'UTC' });
const longMonthFormatter = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/**
 * '2026-02' → 'feb 2026' · short: 'feb' · long: 'Febrero de 2026'.
 */
export function monthLabel(month, { short = false, long = false } = {}) {
  const [y, m] = month.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, 1));
  if (long) {
    const text = longMonthFormatter.format(date);
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  return (short ? shortMonthFormatter : monthFormatter).format(date).replace('.', '');
}
