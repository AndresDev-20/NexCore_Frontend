import { Activity, CalendarClock, Coins, Globe, Layers, Server } from 'lucide-react';

/**
 * Pestañas del módulo Infraestructura (Fase 16). Todo el módulo exige
 * infrastructure.read; Costos además infrastructure.financial.
 */
export const INFRASTRUCTURE_TABS = [
  { to: '/infrastructure', label: 'Renovaciones', icon: CalendarClock, end: true, permission: 'infrastructure.read' },
  { to: '/infrastructure/servers', label: 'Servidores', icon: Server, permission: 'infrastructure.read' },
  { to: '/infrastructure/domains', label: 'Dominios', icon: Globe, permission: 'infrastructure.read' },
  { to: '/infrastructure/services', label: 'Servicios', icon: Layers, permission: 'infrastructure.read' },
  { to: '/infrastructure/monitoring', label: 'Monitoreo', icon: Activity, permission: 'infrastructure.read' },
  { to: '/infrastructure/costs', label: 'Costos', icon: Coins, permission: 'infrastructure.financial' },
];
