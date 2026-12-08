/**
 * Formateo para la interfaz de NexCore (es-CO, hora de Bogotá).
 *
 * Los importes llegan del backend como string ("1250000.50") para no perder
 * precisión. Intl.NumberFormat acepta strings y los formatea de forma exacta,
 * por eso aquí NUNCA se convierten con parseFloat/Number.
 */
const LOCALE = 'es-CO';
const TIME_ZONE = 'America/Bogota';

const moneyFormatters = new Map();

function getMoneyFormatter(currency, compact) {
  const key = `${currency}-${compact}`;
  if (!moneyFormatters.has(key)) {
    moneyFormatters.set(
      key,
      new Intl.NumberFormat(LOCALE, {
        style: 'currency',
        currency,
        currencyDisplay: 'code',
        notation: compact ? 'compact' : 'standard',
        minimumFractionDigits: compact ? 0 : 2,
        maximumFractionDigits: compact ? 1 : 2,
      })
    );
  }
  return moneyFormatters.get(key);
}

/** formatMoney("12480000.5", "COP") → "COP 12.480.000,50" */
export function formatMoney(amount, currency = 'COP', { compact = false } = {}) {
  if (amount === null || amount === undefined || amount === '') return '—';
  // Intl usa espacios de no separación; se normalizan a espacios simples.
  return getMoneyFormatter(currency, compact).format(amount).replace(/\s/g, ' ');
}

/** formatNumber(1234.5) → "1.234,5" */
export function formatNumber(value, options = {}) {
  if (value === null || value === undefined || value === '') return '—';
  return new Intl.NumberFormat(LOCALE, options).format(value);
}

/** formatPercent(12.5) → "12,5 %" (recibe el porcentaje, no la fracción) */
export function formatPercent(value, fractionDigits = 1) {
  if (value === null || value === undefined || value === '') return '—';
  return new Intl.NumberFormat(LOCALE, {
    style: 'percent',
    maximumFractionDigits: fractionDigits,
  }).format(Number(value) / 100);
}

const SHORT_DATE = { day: 'numeric', month: 'short', year: 'numeric' };

/** formatDate("2026-11-17T21:00:00Z") → "17 nov 2026" (momento exacto, hora de Bogotá) */
export function formatDate(value, options = SHORT_DATE) {
  if (!value) return '—';
  return new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, ...options }).format(
    new Date(value)
  );
}

/** formatDateTime(...) → "17 nov 2026, 4:00 p. m." */
export function formatDateTime(value) {
  return formatDate(value, { ...SHORT_DATE, hour: 'numeric', minute: '2-digit' });
}

/**
 * Fechas de calendario sin hora (vencimientos, entregas, renovaciones):
 * formatDateOnly("2026-11-02") → "2 nov 2026".
 * No se convierten a la hora de Bogotá; si se hiciera, "2026-11-02" (medianoche
 * UTC) se mostraría como el 1 de noviembre.
 */
export function formatDateOnly(value) {
  if (!value) return '—';
  const [year, month, day] = String(value).slice(0, 10).split('-').map(Number);
  return new Intl.DateTimeFormat(LOCALE, { ...SHORT_DATE, timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, day))
  );
}

/**
 * Tasa de cambio para mostrar: formatRate("4012.500000") → "4.012,50".
 * Muestra entre 2 y 6 decimales según los que tenga (sin ceros de relleno).
 */
export function formatRate(value) {
  if (value === null || value === undefined || value === '') return '—';
  return new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 6 }).format(value);
}

/**
 * Convierte lo que el usuario escribe en una tasa válida para la API.
 * Acepta coma o punto decimal: "4012,5" → "4012.5". No admite separadores de miles.
 */
export function normalizeRateInput(value) {
  const text = String(value ?? '').trim();
  return text.includes(',') && !text.includes('.') ? text.replace(',', '.') : text;
}
