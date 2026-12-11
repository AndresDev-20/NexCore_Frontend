import { CalendarClock, LayoutDashboard, Scale, Sprout, Store, Users2, Wallet } from 'lucide-react';

/**
 * Pestañas de NexCoffe; también son los enlaces del menú lateral. En el mismo
 * orden del menú: primero el levante del cultivo y después la producción.
 */
export const COFFEE_TABS = [
  { to: '/coffee', label: 'Panel', icon: LayoutDashboard, end: true },
  { to: '/coffee/lots', label: 'Lotes', icon: Sprout },
  { to: '/coffee/investments', label: 'Gastos e inversiones', icon: Wallet },
  { to: '/coffee/care', label: 'Plan de labores', icon: CalendarClock },
  { to: '/coffee/harvest', label: 'Cosecha', icon: Scale },
  { to: '/coffee/pickers', label: 'Recolectores', icon: Users2 },
  { to: '/coffee/sales', label: 'Ventas y bodega', icon: Store },
];
