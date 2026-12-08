/**
 * Formato y orden de las celdas de un reporte según el tipo de su columna
 * (money, number, percent, month, date, text). Los importes llegan como
 * texto decimal: se formatean y comparan sin pasar por Number.
 */
import { compareDecimal, multiplyDecimal } from '../../utils/decimal';
import { formatDateOnly, formatMoney, formatNumber, formatPercent } from '../../utils/format';
import { monthLabel } from '../finance/finance-period';

const isEmpty = (value) => value === null || value === undefined || value === '';

/** Moneda de una celda de importe: la de la fila (currencyKey) o la base. */
export const currencyOf = (column, row, baseCurrency) => (column.currencyKey ? row?.[column.currencyKey] : null) || baseCurrency;

/** Texto de una celda. */
export function cellText(column, row, baseCurrency) {
  const value = row?.[column.key];
  if (isEmpty(value)) return '—';
  switch (column.type) {
    case 'money':
      return formatMoney(value, currencyOf(column, row, baseCurrency));
    case 'number':
      return formatNumber(value, { maximumFractionDigits: 2 });
    case 'percent':
      // El servidor envía la fracción con 4 decimales («0.6667»).
      return formatPercent(multiplyDecimal('100', value));
    case 'month':
      return /^\d{4}-\d{2}$/.test(value) ? monthLabel(value) : String(value);
    case 'date':
      return /^\d{4}-\d{2}-\d{2}/.test(value) ? formatDateOnly(value) : String(value);
    default:
      return String(value);
  }
}

/** ¿Importe negativo? (para pintarlo distinto) */
export const isNegativeCell = (column, row) => ['money', 'number', 'percent'].includes(column.type) && String(row?.[column.key] ?? '').startsWith('-');

export const isNumericColumn = (column) => ['money', 'number', 'percent'].includes(column.type);

const SCALE = { money: 2, number: 2, percent: 4 };

/** Compara dos filas por una columna (vacíos al final). */
export function compareRows(column, a, b) {
  const x = a[column.key];
  const y = b[column.key];
  if (isEmpty(x) || isEmpty(y)) return isEmpty(x) === isEmpty(y) ? 0 : isEmpty(x) ? 1 : -1;
  if (isNumericColumn(column)) {
    return compareDecimal(String(x), String(y), SCALE[column.type]);
  }
  return String(x).localeCompare(String(y), 'es');
}
