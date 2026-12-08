import { CalendarDays, Clock, Columns3, List } from 'lucide-react';

/**
 * Pestañas del módulo Tareas (Fase 20). Todo el módulo exige tasks.read.
 * Lista, Tablero, Calendario (por fecha límite) y Horas.
 */
export const TASK_TABS = [
  { to: '/tasks', label: 'Lista', icon: List, end: true, permission: 'tasks.read' },
  { to: '/tasks/board', label: 'Tablero', icon: Columns3, permission: 'tasks.read' },
  { to: '/tasks/calendar', label: 'Calendario', icon: CalendarDays, permission: 'tasks.read' },
  { to: '/tasks/hours', label: 'Horas', icon: Clock, permission: 'tasks.read' },
];
