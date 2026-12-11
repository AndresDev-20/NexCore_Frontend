/**
 * Aritmética decimal EXACTA para vistas previas de dinero en el navegador
 * (mismo criterio que Backend/src/utils/decimal.js: BigInt, nunca Number).
 * El servidor siempre recalcula: esto solo evita mostrar algo distinto a lo
 * que se guardará.
 */

function toUnits(value, scale = 2) {
  const text = String(value ?? '').trim();
  const match = /^(-)?(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) throw new Error(`Importe inválido: "${value}"`);
  const [, sign, int, frac = ''] = match;
  if (frac.length > scale) throw new Error(`Más de ${scale} decimales: "${value}"`);
  const units = BigInt(int + frac.padEnd(scale, '0'));
  return sign ? -units : units;
}

function fromUnits(units, scale = 2) {
  const negative = units < 0n;
  const digits = (negative ? -units : units).toString().padStart(scale + 1, '0');
  const text = scale ? `${digits.slice(0, -scale)}.${digits.slice(-scale)}` : digits;
  return negative ? `-${text}` : text;
}

/** División entera redondeando la mitad hacia afuera del cero. */
function divideRounded(numerator, denominator) {
  const negative = (numerator < 0n) !== (denominator < 0n);
  const n = numerator < 0n ? -numerator : numerator;
  const d = denominator < 0n ? -denominator : denominator;
  let quotient = n / d;
  if ((n % d) * 2n >= d) quotient += 1n;
  return negative ? -quotient : quotient;
}

/** addDecimal('1000000', '190000.5') → '1190000.50' */
export function addDecimal(a, b) {
  return fromUnits(toUnits(a) + toUnits(b));
}

/** subtractDecimal('100', '0.01') → '99.99' */
export function subtractDecimal(a, b) {
  return fromUnits(toUnits(a) - toUnits(b));
}

/** percentOf('1000000', 19) → '190000.00' (redondeo a 2 decimales, mitad hacia afuera). */
export function percentOf(amount, percent) {
  return fromUnits(divideRounded(toUnits(amount) * BigInt(percent), 100n));
}

/**
 * multiplyDecimal('100', '3950.5') → '395050.00' (importe × tasa de 6 decimales,
 * redondeo a 2 decimales, mitad hacia afuera; mismo criterio que el backend).
 */
export function multiplyDecimal(amount, rate) {
  return fromUnits(divideRounded(toUnits(amount, 2) * toUnits(rate, 6), 1000000n));
}

/**
 * divideByInteger('1500000', 12) → '125000.00' (importe entre un entero, p. ej.
 * meses de una periodicidad; redondeo a 2 decimales, mitad hacia afuera).
 */
export function divideByInteger(amount, divisor) {
  return fromUnits(divideRounded(toUnits(amount), BigInt(divisor)));
}

/** minDecimal('5', '3.5') → '3.50' */
export function minDecimal(a, b) {
  return compareDecimal(a, b) <= 0 ? fromUnits(toUnits(a)) : fromUnits(toUnits(b));
}

/** ¿Es un texto decimal válido con máximo `scale` decimales? */
export function isDecimal(value, scale = 2) {
  return new RegExp(`^-?\\d+(\\.\\d{1,${scale}})?$`).test(String(value ?? '').trim());
}

/** -1, 0 o 1. `scale`: decimales admitidos (6 para tasas de cambio). */
export function compareDecimal(a, b, scale = 2) {
  const diff = toUnits(a, scale) - toUnits(b, scale);
  return diff === 0n ? 0 : diff < 0n ? -1 : 1;
}

/**
 * Porcentaje pagado de un documento (0 a 100, entero) para una barra de
 * progreso. Es solo visual.
 */
export function paidPercent(paid, total) {
  const t = toUnits(total);
  if (t <= 0n) return 0;
  const pct = divideRounded(toUnits(paid) * 100n, t);
  return Number(pct < 0n ? 0n : pct > 100n ? 100n : pct);
}

const pow10 = (n) => 10n ** BigInt(n);

/**
 * multiplyScaled('1.5', '125', { aScale: 2, bScale: 3, resultScale: 3 }) → '187.500'
 * Producto exacto con las escalas de cada valor; redondeo mitad hacia afuera
 * (mismo criterio que multiplyDecimal del backend).
 */
export function multiplyScaled(a, b, { aScale = 2, bScale = 2, resultScale = 2 } = {}) {
  const product = toUnits(a, aScale) * toUnits(b, bScale);
  const shift = aScale + bScale - resultScale;
  return fromUnits(shift >= 0 ? divideRounded(product, pow10(shift)) : product * pow10(-shift), resultScale);
}

/** divideScaled('187.5', '12.5', { aScale: 3, bScale: 3, resultScale: 6 }) → '15.000000' */
export function divideScaled(a, b, { aScale = 2, bScale = 2, resultScale = 2 } = {}) {
  const numerator = toUnits(a, aScale) * pow10(bScale + resultScale);
  const denominator = toUnits(b, bScale) * pow10(aScale);
  return fromUnits(divideRounded(numerator, denominator), resultScale);
}
