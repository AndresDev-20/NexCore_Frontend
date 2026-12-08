import { formatNumber } from '../../utils/format';
import { parseMoneyInput } from '../../utils/money-input';

/**
 * Precio contratado de servidores, dominios y servicios: precio, moneda y
 * periodicidad van juntos (los tres o ninguno) y solo con infrastructure.financial.
 */
export const PRICE_FIELDS = ['contractPrice', 'currencyCode', 'billingCycle'];

/** Valores iniciales del formulario a partir del registro. */
export const priceDefaults = (record) => ({
  contractPrice: record?.contractPrice ? formatNumber(record.contractPrice, { minimumFractionDigits: 0, maximumFractionDigits: 2 }) : '',
  currencyCode: record?.currencyCode ?? '',
  billingCycle: record?.billingCycle ?? '',
});

/** Regla de React Hook Form para cada parte del precio. */
export const priceRule = (field) => ({
  validate: (value, values) => {
    const filled = PRICE_FIELDS.map((f) => String(values[f] ?? '').trim() !== '');
    if (filled.some(Boolean) && String(value ?? '').trim() === '') return 'Completa precio, moneda y periodicidad (o deja los tres vacíos)';
    if (field === 'contractPrice' && value && parseMoneyInput(value) === null) return 'Escribe un valor válido, por ejemplo 120.000';
    return true;
  },
});

/** Las tres partes listas para la API ('' = sin precio). */
export const pricePayload = (values) => ({
  contractPrice: parseMoneyInput(values.contractPrice) ?? '',
  currencyCode: values.currencyCode,
  billingCycle: values.billingCycle,
});

/** Opciones de moneda: activas, más la del registro si ya no está activa. */
export function currencyOptions(currencies, current) {
  const options = currencies.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }));
  if (current && !options.some((c) => c.value === current)) options.push({ value: current, label: `${current} (inactiva)` });
  return options;
}

/**
 * PATCH mínimo: solo los campos cambiados; si cambia una parte del precio se
 * envían las tres. `payload` ya trae los valores convertidos.
 */
export function changedPayload(fields, dirtyFields, payload, canSeeCosts) {
  const changed = fields.filter((f) => dirtyFields[f]);
  if (canSeeCosts && changed.some((f) => PRICE_FIELDS.includes(f))) changed.push(...PRICE_FIELDS);
  return Object.fromEntries([...new Set(changed)].filter((f) => f in payload).map((f) => [f, payload[f]]));
}

/** Para crear: sin los campos vacíos. */
export const withoutEmpty = (payload) => Object.fromEntries(Object.entries(payload).filter(([, value]) => value !== '' && value !== null));
