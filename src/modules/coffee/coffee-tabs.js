import { CalendarClock, LayoutDashboard, Sprout, Wallet } from 'lucide-react';

/** Pestañas de NexCoffe (Fase 34); también son los enlaces del menú lateral. */
export const COFFEE_TABS = [
  { to: '/coffee', label: 'Panel', icon: LayoutDashboard, end: true },
  { to: '/coffee/lots', label: 'Lotes', icon: Sprout },
  { to: '/coffee/investments', label: 'Inversiones', icon: Wallet },
  { to: '/coffee/care', label: 'Plan de labores', icon: CalendarClock },
];
