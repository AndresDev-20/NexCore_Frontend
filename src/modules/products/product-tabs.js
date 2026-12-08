import { BadgeCheck, Package, Server } from 'lucide-react';

/**
 * Pestañas del módulo Productos y licencias (Fase 24). Todo el módulo exige
 * products.read; Licencias, además, licenses.read.
 */
export const PRODUCT_TABS = [
  { to: '/products', label: 'Productos', icon: Package, end: true, permission: 'products.read' },
  { to: '/products/licenses', label: 'Licencias', icon: BadgeCheck, permission: 'licenses.read' },
  { to: '/products/installations', label: 'Instalaciones', icon: Server, permission: 'products.read' },
];
