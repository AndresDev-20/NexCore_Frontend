import { Bean, Droplets, Ellipsis, Landmark, PiggyBank, Scissors, Shovel, SprayCan, Sprout, Truck, Users, Wallet, Wrench, History, HandCoins } from 'lucide-react';

/**
 * Textos, iconos y colores de NexCoffe (Fase 34). Los valores (claves en
 * inglés) son los del backend: constants/coffee.js.
 */

/** Labores o tipos de inversión. `color`: variable CSS del tono café. */
export const ACTIVITY_TYPES = {
  fertilizer: { label: 'Abono', icon: Shovel, color: 'var(--coffee-leaf)' },
  foliar: { label: 'Fertilizante foliar', icon: Droplets, color: 'var(--coffee-sky)' },
  pest_control: { label: 'Fumigación', icon: SprayCan, color: 'var(--coffee-cherry)' },
  weeding: { label: 'Limpia', icon: Scissors, color: 'var(--coffee-lime)' },
  planting: { label: 'Siembra o resiembra', icon: Sprout, color: 'var(--coffee-sprout)' },
  labor: { label: 'Jornales', icon: Users, color: 'var(--coffee-amber)' },
  supplies: { label: 'Herramientas e insumos', icon: Wrench, color: 'var(--coffee-steel)' },
  transport: { label: 'Transporte', icon: Truck, color: 'var(--coffee-bean)' },
  other: { label: 'Otra', icon: Ellipsis, color: 'var(--coffee-muted)' },
};

export const ACTIVITY_OPTIONS = Object.entries(ACTIVITY_TYPES).map(([value, { label }]) => ({ value, label }));

/** Ejemplos para el campo «¿Qué se hizo?» según la labor. */
export const ACTIVITY_HINTS = {
  fertilizer: 'Abonada de mitad de año',
  foliar: 'Aplicación foliar de elementos menores',
  pest_control: 'Fumigación contra broca',
  weeding: 'Limpia con guadaña',
  planting: 'Resiembra de colinos',
  labor: 'Jornales de plateo',
  supplies: 'Compra de machetes y bomba de espalda',
  transport: 'Flete de los bultos de abono',
  other: 'Análisis de suelo',
};

export const UNITS = {
  bag: { label: 'Bultos', short: 'bto' },
  kg: { label: 'Kilos', short: 'kg' },
  g: { label: 'Gramos', short: 'g' },
  l: { label: 'Litros', short: 'L' },
  ml: { label: 'Mililitros (cc)', short: 'cc' },
  workday: { label: 'Jornales', short: 'jornal' },
  unit: { label: 'Unidades', short: 'und' },
};

export const UNIT_OPTIONS = Object.entries(UNITS).map(([value, { label }]) => ({ value, label }));

/** De dónde salió el dinero. */
export const FUNDING_SOURCES = {
  account: { label: 'Cuenta de NexCore', short: 'Nexoon', icon: Wallet, tone: 'primary', hint: 'Baja el saldo de esa cuenta y el flujo de caja de Nexoon. No es gasto de Nexoon: su utilidad no cambia.' },
  historic: { label: 'Nexoon antes de NexCore', short: 'Nexoon (antes)', icon: History, tone: 'primary', hint: 'Plata de Nexoon que gastaste antes de usar NexCore. Ya está en el saldo inicial de las cuentas: no se descuenta otra vez.' },
  loan: { label: 'Préstamo', short: 'Préstamo', icon: Landmark, tone: 'warning', hint: 'Anota de quién es el préstamo. No toca las cuentas de Nexoon.' },
  own: { label: 'Dinero propio', short: 'Propio', icon: PiggyBank, tone: 'success', hint: 'Tu plata por fuera de NexCore. No toca las cuentas de Nexoon.' },
  other: { label: 'Otra fuente', short: 'Otra', icon: HandCoins, tone: 'neutral', hint: 'Cualquier otra fuente. No toca las cuentas de Nexoon.' },
};

export const FUNDING_OPTIONS = Object.entries(FUNDING_SOURCES).map(([value, { label }]) => ({ value, label }));

/** Etapas del lote por edad. */
export const STAGES = {
  growing: { label: 'Levante', tone: 'success', hint: 'Creciendo: todavía no florece' },
  flowering: { label: 'Primera floración', tone: 'warning', hint: 'Ya se acerca la primera cosecha' },
  producing: { label: 'En producción', tone: 'danger', hint: 'Ya da café' },
};

export const LOT_STATUSES = {
  active: { label: 'En cultivo', tone: 'success' },
  renovating: { label: 'En renovación', tone: 'warning' },
  retired: { label: 'Retirado', tone: 'neutral' },
};

export const LOT_STATUS_OPTIONS = Object.entries(LOT_STATUSES).map(([value, { label }]) => ({ value, label }));

export const VARIETY_SUGGESTIONS = ['Castillo', 'Cenicafé 1', 'Colombia', 'Caturra', 'Tabi', 'Típica', 'Borbón', 'Geisha'];

/** Estado de una labor del plan. */
export const DUE_STATUSES = {
  overdue: { label: 'Vencida', tone: 'danger' },
  soon: { label: 'Pronto', tone: 'warning' },
  ok: { label: 'Al día', tone: 'success' },
  inactive: { label: 'Pausada', tone: 'neutral' },
};

export const INVESTMENT_STATUSES = {
  confirmed: { label: 'Registrada', tone: 'success' },
  void: { label: 'Anulada', tone: 'neutral' },
};

/** «11 meses y 4 días», «1 año y 2 meses». */
export function ageText(age) {
  if (!age) return '—';
  const { months, days } = age;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  if (years > 0) return rest ? `${plural(years, 'año', 'años')} y ${plural(rest, 'mes', 'meses')}` : plural(years, 'año', 'años');
  if (months > 0) return days ? `${plural(months, 'mes', 'meses')} y ${plural(days, 'día', 'días')}` : plural(months, 'mes', 'meses');
  return plural(days, 'día', 'días');
}

/** «Faltan 13 meses» o «Ya produce». */
export function harvestText(age) {
  if (!age) return '';
  if (age.stage === 'producing') return 'Ya está en producción';
  const months = Math.floor(age.daysToHarvest / 30.4);
  if (months >= 1) return `Faltan ${months === 1 ? 'cerca de 1 mes' : `cerca de ${months} meses`} para la primera cosecha`;
  return `Faltan ${age.daysToHarvest} día${age.daysToHarvest === 1 ? '' : 's'} para la primera cosecha`;
}

/** «Cada 4 meses», «Cada 6 semanas». */
export function intervalText(value, unit) {
  if (unit === 'week') return value === 1 ? 'Cada semana' : `Cada ${value} semanas`;
  return value === 1 ? 'Cada mes' : `Cada ${value} meses`;
}

/** «Vence hoy», «Hace 3 días», «En 12 días». */
export function dueText(daysLeft) {
  if (daysLeft === null || daysLeft === undefined) return '';
  if (daysLeft === 0) return 'Toca hoy';
  if (daysLeft < 0) return `Se pasó hace ${-daysLeft} día${daysLeft === -1 ? '' : 's'}`;
  return `En ${daysLeft} día${daysLeft === 1 ? '' : 's'}`;
}

/** «5 bultos de Producción 25-4-24» */
export function quantityText(investment) {
  if (!investment.quantity) return investment.product ?? '';
  const qty = Number(investment.quantity).toLocaleString('es-CO', { maximumFractionDigits: 3 });
  const unit = UNITS[investment.unit]?.short ?? '';
  return `${qty} ${unit}${investment.product ? ` · ${investment.product}` : ''}`;
}

export const BEAN_ICON = Bean;
