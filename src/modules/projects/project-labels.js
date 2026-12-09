import { AlertTriangle, ArrowDown, ArrowUp, Minus } from 'lucide-react';
import { formatNumber } from '../../utils/format';

/** Textos en español de los valores que maneja la API de proyectos. */

export const PROJECT_CATEGORIES = [
  { value: 'custom_software', label: 'Software a la medida' },
  { value: 'business_system', label: 'Sistema empresarial' },
  { value: 'automation', label: 'Automatización' },
  { value: 'ai_chatbot', label: 'IA / chatbot' },
  { value: 'integration_api', label: 'Integración / API' },
  { value: 'whatsapp', label: 'WhatsApp Business' },
  { value: 'website', label: 'Sitio web' },
  { value: 'own_product', label: 'Producto propio (Nex…)' },
  { value: 'other', label: 'Otro' },
];

export const categoryLabel = (value) => PROJECT_CATEGORIES.find((c) => c.value === value)?.label ?? value;

/** Orden del ciclo de vida (como lo recorre normalmente un proyecto). */
export const PROJECT_STATUSES = {
  idea: { label: 'Idea' },
  quotation: { label: 'Cotización' },
  approved: { label: 'Aprobado' },
  development: { label: 'Desarrollo' },
  testing: { label: 'Pruebas' },
  production: { label: 'Producción' },
  maintenance: { label: 'Mantenimiento' },
  suspended: { label: 'Suspendido' },
  finished: { label: 'Finalizado' },
  cancelled: { label: 'Cancelado' },
};

export const STATUS_ORDER = Object.keys(PROJECT_STATUSES);

/** En curso: no se archivan (regla del backend). */
export const ACTIVE_STATUSES = ['approved', 'development', 'testing', 'production', 'maintenance'];
export const CLOSED_STATUSES = ['finished', 'cancelled'];

export const PROJECT_PRIORITIES = {
  low: { label: 'Baja', icon: ArrowDown },
  medium: { label: 'Media', icon: Minus },
  high: { label: 'Alta', icon: ArrowUp },
  critical: { label: 'Crítica', icon: AlertTriangle },
};

export const MILESTONE_STATUSES = {
  pending: { label: 'Pendiente' },
  delivered: { label: 'Entregada' },
  cancelled: { label: 'Cancelada' },
};

export const VERSION_ENVIRONMENTS = [
  { value: 'production', label: 'Producción' },
  { value: 'staging', label: 'Staging (pruebas)' },
  { value: 'development', label: 'Desarrollo' },
];

export const environmentLabel = (value) => VERSION_ENVIRONMENTS.find((e) => e.value === value)?.label ?? value;

/** Sugerencias para el campo de tecnologías (se puede escribir cualquier otra). */
export const TECHNOLOGY_SUGGESTIONS = [
  'React', 'Vite', 'Node.js', 'Express', 'Sequelize', 'MySQL', 'PostgreSQL', 'MongoDB', 'Redis',
  'TypeScript', 'JavaScript', 'Python', 'Django', 'FastAPI', 'PHP', 'Laravel', 'Docker', 'Nginx', 'PM2',
  'WhatsApp Cloud API', 'OpenAI API', 'Claude API', 'n8n', 'React Native', 'Flutter', 'AWS', 'Hostinger VPS',
];

/**
 * Datos iniciales del formulario de proyecto a partir de una oportunidad
 * ganada (nombre, descripción y, con permiso financiero, el valor como precio de lista).
 */
export function projectFromOpportunity(opportunity, { canSeeFinancial }) {
  const initial = {
    // Fase 32: el proyecto no lleva cliente; la venta a ese cliente se registra después.
    name: opportunity.title,
    description: opportunity.description ?? '',
  };
  if (canSeeFinancial && opportunity.estimatedAmount) {
    initial.developmentPrice = formatNumber(opportunity.estimatedAmount, { maximumFractionDigits: 2 });
    initial.currencyCode = opportunity.currencyCode;
  }
  return initial;
}

/** ¿La entrega estimada ya pasó sin entregarse? */
export function isDeliveryLate(project, today) {
  return Boolean(
    project.estimatedDeliveryDate &&
      !project.actualDeliveryDate &&
      project.estimatedDeliveryDate < today &&
      !CLOSED_STATUSES.includes(project.status) &&
      project.status !== 'suspended'
  );
}

/** Compradores en una línea (Fase 32): «Sin ventas aún» · «Carlos» · «Carlos y 2 más». */
export function buyersText(clients = []) {
  if (!clients.length) return null;
  return clients.length === 1 ? clients[0].name : `${clients[0].name} y ${clients.length - 1} más`;
}

/** Estados de una venta de proyecto (Fase 32). */
export const SALE_STATUSES = {
  in_progress: { label: 'En curso', tone: 'primary' },
  delivered: { label: 'Entregada', tone: 'success' },
  cancelled: { label: 'Cancelada', tone: 'danger' },
};
