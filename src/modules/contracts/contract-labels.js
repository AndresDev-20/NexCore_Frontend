import { Code2, Headset, LifeBuoy, Package, Repeat, Server } from 'lucide-react';

/** Textos del módulo Contratos (mismos valores que el backend). */

export const CONTRACT_TYPES = {
  development: { label: 'Desarrollo', icon: Code2 },
  maintenance: { label: 'Mantenimiento', icon: LifeBuoy },
  support: { label: 'Soporte', icon: Headset },
  subscription: { label: 'Suscripción', icon: Repeat },
  hosting: { label: 'Hosting', icon: Server },
  other: { label: 'Otro', icon: Package },
};

export const contractType = (type) => CONTRACT_TYPES[type] ?? CONTRACT_TYPES.other;

export const CONTRACT_STATUSES = {
  draft: { label: 'Borrador', tone: 'neutral' },
  active: { label: 'Activo', tone: 'success' },
  suspended: { label: 'Suspendido', tone: 'warning' },
  ended: { label: 'Terminado', tone: 'neutral' },
  cancelled: { label: 'Cancelado', tone: 'danger' },
};

/** Acciones de estado que ofrece la ficha según el estado actual (como el backend). */
export const CONTRACT_ACTIONS = {
  draft: ['active', 'cancelled'],
  active: ['suspended', 'ended', 'cancelled'],
  suspended: ['active', 'ended', 'cancelled'],
  ended: [],
  cancelled: [],
};

export const SERVICE_STATUSES = {
  active: { label: 'Activo', tone: 'success' },
  paused: { label: 'Pausado', tone: 'warning' },
  ended: { label: 'Terminado', tone: 'neutral' },
};

/** Periodicidad de los servicios recurrentes y cuántos meses cubre cada período. */
export const SERVICE_CYCLES = {
  monthly: { label: 'Mensual', short: '/mes', months: 1 },
  quarterly: { label: 'Trimestral', short: '/trimestre', months: 3 },
  semiannual: { label: 'Semestral', short: '/semestre', months: 6 },
  annual: { label: 'Anual', short: '/año', months: 12 },
  // Fase 32: hosting y mantenimiento que se renueva cada 2 años.
  biennial: { label: 'Cada 2 años', short: '/2 años', months: 24 },
};

/** "Termina en 12 días" · "Terminó hace 3 días" · "Termina hoy" */
export function daysText(days, { future = 'En', past = 'Hace' } = {}) {
  if (days === null || days === undefined) return null;
  if (days === 0) return 'Hoy';
  if (days === 1) return 'Mañana';
  if (days === -1) return 'Ayer';
  return days > 0 ? `${future} ${days} días` : `${past} ${-days} días`;
}

export function daysTone(days) {
  if (days === null || days === undefined) return 'neutral';
  if (days < 0) return 'danger';
  if (days <= 15) return 'warning';
  if (days <= 45) return 'primary';
  return 'neutral';
}

/** ¿El texto decimal es cero? Sin convertir a número. */
export const isZero = (amount) => !amount || /^-?0+(\.0+)?$/.test(String(amount).trim());
