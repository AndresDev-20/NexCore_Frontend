/**
 * Plan de pagos de una venta (Fase 32): cuotas y descuento con aritmética
 * exacta en centavos (BigInt), nunca con Number. El servidor valida igual.
 */
const UNIT = 100n;

function toCents(value) {
  const text = String(value ?? '').trim();
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;
  return BigInt(match[1]) * UNIT + BigInt((match[2] ?? '').padEnd(2, '0'));
}

function fromCents(cents) {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  return `${negative ? '-' : ''}${abs / UNIT}.${String(abs % UNIT).padStart(2, '0')}`;
}

/** '2026-01-31' + 1 mes → '2026-02-28' (sin pasarse de mes). */
export function addMonthsDate(date, months) {
  const [y, m, d] = date.split('-').map(Number);
  const total = y * 12 + (m - 1) + months;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}

/**
 * Plan sugerido: anticipo opcional (en la fecha de la venta) y `count` cuotas
 * mensuales iguales desde `firstDate`; el residuo de centavos va a la última.
 * Devuelve [{ key, label, amount, dueDate }] o [] si los datos no alcanzan.
 */
export function buildPlan({ total, advance = '', saleDate, count, firstDate }) {
  const totalCents = toCents(total);
  if (totalCents === null || totalCents <= 0n) return [];
  const advanceCents = advance ? toCents(advance) ?? 0n : 0n;
  if (advanceCents < 0n || advanceCents > totalCents) return [];
  const n = Math.max(0, Math.min(60, Number(count) || 0));
  const rest = totalCents - advanceCents;
  const items = [];
  if (advanceCents > 0n) items.push({ key: 'advance', label: 'Anticipo', amount: fromCents(advanceCents), dueDate: saleDate });
  if (rest > 0n) {
    const parts = n || 1;
    const base = rest / BigInt(parts);
    const remainder = rest - base * BigInt(parts);
    for (let i = 0; i < parts; i += 1) {
      const amount = i === parts - 1 ? base + remainder : base;
      items.push({ key: `c${i}`, label: parts === 1 && !items.length ? 'Pago único' : `Cuota ${i + 1} de ${parts}`, amount: fromCents(amount), dueDate: addMonthsDate(firstDate || saleDate, i) });
    }
  }
  return items;
}

/** Suma de las cuotas (texto decimal) o null si alguna no es válida. */
export function sumPlan(items) {
  let total = 0n;
  for (const item of items) {
    const cents = toCents(item.amount);
    if (cents === null || cents <= 0n) return null;
    total += cents;
  }
  return fromCents(total);
}

/** Diferencia (a − b) como texto decimal; null si alguno no es válido. */
export function minus(a, b) {
  const x = toCents(a);
  const y = toCents(b);
  return x === null || y === null ? null : fromCents(x - y);
}

/** Descuento frente al precio de lista: { amount, percent } (percent con 2 decimales) o null. */
export function discountOf(listPrice, agreedPrice) {
  const list = toCents(listPrice);
  const agreed = toCents(agreedPrice);
  if (list === null || agreed === null || list <= 0n || agreed >= list) return null;
  const diff = list - agreed;
  const basis = (diff * 10000n + list / 2n) / list; // porcentaje × 100
  return { amount: fromCents(diff), percent: `${basis / 100n},${String(basis % 100n).padStart(2, '0')}` };
}
