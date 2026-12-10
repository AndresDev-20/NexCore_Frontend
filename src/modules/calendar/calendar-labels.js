import { CalendarDays, CircleDollarSign, Coffee, FileSignature, Flag, ListChecks, PhoneCall, Server } from 'lucide-react';

/** Fuentes del calendario (mismas claves que el backend), con su color e ícono. */
export const SOURCES = {
  events: { label: 'Eventos', icon: CalendarDays, tone: 'events' },
  tasks: { label: 'Tareas', icon: ListChecks, tone: 'tasks' },
  milestones: { label: 'Entregas', icon: Flag, tone: 'milestones' },
  receivables: { label: 'Cobros', icon: CircleDollarSign, tone: 'receivables' },
  payables: { label: 'Pagos', icon: CircleDollarSign, tone: 'payables' },
  contracts: { label: 'Contratos', icon: FileSignature, tone: 'contracts' },
  renewals: { label: 'Renovaciones', icon: Server, tone: 'renewals' },
  activities: { label: 'Seguimientos', icon: PhoneCall, tone: 'activities' },
  // Fase 34: próximas labores del plan de NexCoffe (coffee.read).
  coffee: { label: 'Labores del café', icon: Coffee, tone: 'coffee' },
};

export const SOURCE_ORDER = Object.keys(SOURCES);
/** Las que admite "solo lo mío". */
export const MINE_SOURCES = ['events', 'tasks', 'activities'];

export const EVENT_TYPES = {
  meeting: 'Reunión',
  reminder: 'Recordatorio',
  other: 'Otro',
};

export const EVENT_VISIBILITY = {
  private: 'Privado (yo y mis invitados)',
  company: 'De empresa (todos los que ven el calendario)',
};

/** Pantalla a la que lleva cada ítem (los eventos se abren en su ventana: null). */
export function itemPath(item) {
  switch (item.source) {
    case 'tasks':
      return `/tasks/${item.id}`;
    case 'milestones':
      return item.meta?.projectId ? `/projects/${item.meta.projectId}` : null;
    case 'receivables':
      return `/finance/receivables/${item.id}`;
    case 'payables':
      return `/finance/payables/${item.id}`;
    case 'contracts':
      return `/contracts/${item.id}`;
    case 'renewals':
      return item.meta?.kind === 'server' ? `/infrastructure/servers/${item.id}` : item.meta?.kind === 'domain' ? '/infrastructure/domains' : '/infrastructure/services';
    case 'activities':
      return item.meta?.clientId ? `/clients/${item.meta.clientId}` : null;
    case 'coffee':
      return '/coffee/care';
    default:
      return null;
  }
}
