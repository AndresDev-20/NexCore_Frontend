import { CalendarClock, LayoutDashboard, Scale, Sprout, Store, Users2, Wallet } from 'lucide-react';

/** Pestañas de NexCoffe (Fases 34 y 35); también son los enlaces del menú lateral. */
export const COFFEE_TABS = [
  { to: '/coffee', label: 'Panel', icon: LayoutDashboard, end: true },
  { to: '/coffee/harvest', label: 'Cosecha', icon: Scale },
  { to: '/coffee/pickers', label: 'Recolectores', icon: Users2 },
  { to: '/coffee/sales', label: 'Ventas y bodega', icon: Store },
  { to: '/coffee/lots', label: 'Lotes', icon: Sprout },
  { to: '/coffee/investments', label: 'Gastos e inversiones', icon: Wallet },
  { to: '/coffee/care', label: 'Plan de labores', icon: CalendarClock },
];
