/**
 * Cálculos de presentación del Dashboard con importes como texto decimal
 * (BigInt en utils/decimal.js, nunca Number). El servidor ya hizo las cuentas;
 * aquí solo se comparan y se restan dos cifras para mostrar la diferencia.
 */
import { compareDecimal, multiplyDecimal, subtractDecimal } from '../../utils/decimal';
import { formatMoney, formatNumber, formatPercent } from '../../utils/format';
import { monthLabel } from '../finance/finance-period';

const stripSign = (value) => value.replace(/^-/, '');

/**
 * Tendencia de un importe frente al período anterior.
 * goodWhenUp: si subir es bueno (facturado) o malo (causado).
 */
export function moneyTrend(current, previous, currency, { goodWhenUp = true } = {}) {
  const diff = subtractDecimal(current, previous);
  const sign = compareDecimal(diff, '0');
  if (sign === 0) return { direction: 'flat', label: 'Igual que el mes anterior' };
  return {
    direction: sign > 0 ? 'up' : 'down',
    positive: sign > 0 ? goodWhenUp : !goodWhenUp,
    label: `${sign > 0 ? '+' : '−'}${formatMoney(stripSign(diff), currency, { compact: true })}`,
  };
}

/** Margen (fracción con 4 decimales, «0.3512») → porcentaje con 2 decimales («35.12»); null sin facturación. */
export const marginPercent = (margin) => (margin === null || margin === undefined ? null : multiplyDecimal('100', margin));

/** «35,1 %» o «—». */
export const marginText = (margin) => (margin === null || margin === undefined ? '—' : formatPercent(marginPercent(margin)));

/** Diferencia de margen en puntos porcentuales; sin tendencia si algún mes no tuvo facturación. */
export function marginTrend(current, previous) {
  if (current === null || previous === null) return null;
  const diff = subtractDecimal(marginPercent(current), marginPercent(previous));
  const sign = compareDecimal(diff, '0');
  if (sign === 0) return { direction: 'flat', label: 'Igual que el mes anterior' };
  return {
    direction: sign > 0 ? 'up' : 'down',
    positive: sign > 0,
    label: `${sign > 0 ? '+' : '−'}${formatNumber(stripSign(diff), { maximumFractionDigits: 1 })} pts`,
  };
}

/** «1–29 nov 2026». */
export function periodText({ from, to }) {
  const [, , fromDay] = from.split('-').map(Number);
  const [, , toDay] = to.split('-').map(Number);
  const days = fromDay === toDay ? `${toDay}` : `${fromDay}–${toDay}`;
  return `${days} ${monthLabel(to.slice(0, 7), { short: true })}`;
}

/** scale: decimales del valor (2 en importes, 4 en márgenes). */
export const isPositive = (amount, scale = 2) => compareDecimal(amount, '0', scale) > 0;
export const isBelowZero = (amount, scale = 2) => compareDecimal(amount, '0', scale) < 0;
