import { Activity, AlarmClock, BadgeCheck, Bell, CalendarPlus, CircleDollarSign, FileSignature, Gauge, Globe, ListChecks, MessageSquare, PlugZap, Server, ServerOff, ShieldAlert, Unplug } from 'lucide-react';

/** Ícono y tono de cada tipo de aviso (mismos tipos que el backend). */
export const NOTIFICATION_TYPES = {
  'task.assigned': { icon: ListChecks, tone: 'primary', label: 'Tarea asignada' },
  'task.commented': { icon: MessageSquare, tone: 'primary', label: 'Comentario' },
  'task.due_soon': { icon: AlarmClock, tone: 'warning', label: 'Tarea por vencer' },
  'calendar.invited': { icon: CalendarPlus, tone: 'primary', label: 'Invitación' },
  'finance.due_soon': { icon: CircleDollarSign, tone: 'warning', label: 'Vencimiento' },
  'finance.overdue': { icon: CircleDollarSign, tone: 'danger', label: 'Vencido' },
  'contract.ending': { icon: FileSignature, tone: 'warning', label: 'Contrato por terminar' },
  'contract.notice': { icon: FileSignature, tone: 'warning', label: 'Fecha de aviso' },
  'infrastructure.renewal': { icon: Server, tone: 'warning', label: 'Renovación' },
  'license.past_due': { icon: BadgeCheck, tone: 'warning', label: 'Licencia con pago vencido' },
  'license.suspended': { icon: BadgeCheck, tone: 'danger', label: 'Licencia suspendida' },
  'license.recovered': { icon: BadgeCheck, tone: 'success', label: 'Licencia al día' },
  'installation.offline': { icon: Unplug, tone: 'danger', label: 'Instalación sin conexión' },
  'installation.recovered': { icon: PlugZap, tone: 'success', label: 'Instalación reconectada' },
  'monitoring.site_down': { icon: Globe, tone: 'danger', label: 'Sitio caído' },
  'monitoring.site_recovered': { icon: Globe, tone: 'success', label: 'Sitio recuperado' },
  'monitoring.server_silent': { icon: ServerOff, tone: 'danger', label: 'Servidor sin reportar' },
  'monitoring.server_recovered': { icon: Activity, tone: 'success', label: 'Servidor reportando' },
  'monitoring.threshold': { icon: Gauge, tone: 'warning', label: 'Umbral superado' },
  'monitoring.ssl_expiring': { icon: ShieldAlert, tone: 'warning', label: 'Certificado por vencer' },
};

export const notificationType = (type) => NOTIFICATION_TYPES[type] ?? { icon: Bell, tone: 'neutral', label: 'Aviso' };

/** A qué pantalla lleva cada vínculo de un aviso (null si no tiene). */
export function notificationPath(link) {
  if (!link) return null;
  const { type, id } = link;
  switch (type) {
    case 'task':
      return `/tasks/${id}`;
    case 'calendar_event':
      return `/calendar?event=${id}`;
    case 'receivable':
      return `/finance/receivables/${id}`;
    case 'payable':
      return `/finance/payables/${id}`;
    case 'payment':
      return `/finance/payments/${id}`;
    case 'contract':
      return `/contracts/${id}`;
    case 'project':
      return `/projects/${id}`;
    case 'server':
      return `/infrastructure/servers/${id}`;
    case 'domain':
      return '/infrastructure/domains';
    case 'service':
      return '/infrastructure/services';
    case 'document':
      return `/documents/${id}`;
    case 'license':
      return `/products/licenses/${id}`;
    case 'product_installation':
      return `/products/installations/${id}`;
    case 'monitored_site':
      return `/infrastructure/monitoring/sites/${id}`;
    default:
      return null;
  }
}

const UNITS = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];
const relative = new Intl.RelativeTimeFormat('es-CO', { numeric: 'auto' });

/** "hace 5 minutos", "ayer", "hace 2 semanas" (para la bandeja). */
export function timeAgo(value, now = Date.now()) {
  const seconds = Math.round((new Date(value).getTime() - now) / 1000);
  if (Math.abs(seconds) < 45) return 'ahora';
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  }
  return relative.format(Math.round(seconds / 60), 'minute');
}
