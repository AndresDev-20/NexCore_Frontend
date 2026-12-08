import { formatMoney } from '../../utils/format';
import { SERVICE_CYCLES } from '../contracts/contract-labels';

/** Textos y valores del módulo Productos y licencias (Fase 24). */

export const PRODUCT_STATUSES = {
  active: { label: 'Activo', tone: 'success' },
  retired: { label: 'Retirado', tone: 'neutral' },
};

/** Planes del contrato v1, en su orden. */
export const PLAN_CODES = ['basic', 'intermediate', 'advanced'];
export const PLAN_LABELS = { basic: 'Básico', intermediate: 'Intermedio', advanced: 'Avanzado' };

export const MANIFEST_SOURCES = {
  upload: 'Subido a mano',
  installation: 'Enviado por una instalación',
};

/** Código de producto como lo valida el backend. */
export const PRODUCT_CODE_PATTERN = /^[a-z][a-z0-9_-]{1,39}$/;

/** "5 usuarios" · "Ilimitado" · "0" */
export function limitText(value, unit) {
  if (value === null || value === undefined) return 'Ilimitado';
  return unit ? `${value} ${unit}` : String(value);
}

/**
 * Convierte la ruta de un error del manifiesto en algo legible:
 * "manifest.plans.basic.features[1]" → "plans.basic.features[1]".
 */
export const manifestField = (field) => String(field ?? '').replace(/^manifest\.?/, '') || 'manifiesto';

/* ------------------------------ instalaciones ------------------------------ */

export const INSTALLATION_ENVIRONMENTS = {
  production: { label: 'Producción', tone: 'primary' },
  staging: { label: 'Pruebas (staging)', tone: 'neutral' },
  development: { label: 'Desarrollo', tone: 'neutral' },
};

export const INSTALLATION_TENANCIES = {
  single: { label: 'Un cliente', hint: 'Un despliegue por cliente (su único tenant es «default»).' },
  multi: { label: 'Varios clientes', hint: 'Un despliegue para varios clientes; cada uno aparece con su tenantRef en el heartbeat.' },
};

/** Estado de conexión según el último heartbeat (lo calcula el servidor). */
export const CONNECTION_STATES = {
  online: { label: 'En línea', tone: 'success' },
  offline: { label: 'Desconectada', tone: 'warning' },
  never: { label: 'Nunca se conectó', tone: 'neutral' },
  revoked: { label: 'Revocada', tone: 'danger' },
};

export const WEBHOOK_STATUSES = {
  pending: { label: 'Pendiente', tone: 'warning' },
  delivered: { label: 'Entregado', tone: 'success' },
  failed: { label: 'Fallido', tone: 'danger' },
};

/* ------------------------------ licencias ------------------------------ */

export const LICENSE_STATUSES = {
  trial: { label: 'Prueba', tone: 'primary' },
  active: { label: 'Activa', tone: 'success' },
  past_due: { label: 'Pago vencido', tone: 'warning' },
  suspended: { label: 'Suspendida', tone: 'danger' },
  cancelled: { label: 'Cancelada', tone: 'neutral' },
};

export const LICENSE_EVENTS = {
  trial_started: 'Prueba iniciada',
  activated: 'Activada',
  subscribed: 'Suscrita a un plan pago',
  plan_changed: 'Cambio de plan',
  suspended: 'Suspendida',
  reactivated: 'Reactivada',
  cancelled: 'Cancelada',
  past_due: 'Pago vencido',
  recovered: 'Al día de nuevo',
  auto_suspended: 'Suspendida por falta de pago',
};

/** Quién puso el estado actual. */
export const STATUS_SOURCES = { manual: 'A mano', auto: 'Por el proceso de pagos' };

/** "COP 142.800,00/mes" (o null sin precio). */
export const priceText = (price) => (price ? `${formatMoney(price.total, price.currencyCode)}${SERVICE_CYCLES[price.billingCycle].short}` : null);
