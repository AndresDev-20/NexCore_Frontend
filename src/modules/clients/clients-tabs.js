import { CalendarClock, KanbanSquare, UsersRound } from 'lucide-react';

/** Pestañas del módulo CRM (Clientes · Embudo · Agenda). */
export const CLIENTS_TABS = [
  { to: '/clients', label: 'Clientes', icon: UsersRound, end: true },
  { to: '/clients/pipeline', label: 'Embudo', icon: KanbanSquare },
  { to: '/clients/agenda', label: 'Agenda', icon: CalendarClock },
];
