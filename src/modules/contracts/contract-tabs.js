import { CalendarClock, FileSignature, Receipt } from 'lucide-react';

/**
 * Pestañas del módulo Contratos (Fase 18). Todo el módulo exige
 * contracts.read; en Cobros, generar exige además finance.create.
 */
export const CONTRACT_TABS = [
  { to: '/contracts', label: 'Contratos', icon: FileSignature, end: true, permission: 'contracts.read' },
  { to: '/contracts/charges', label: 'Cobros', icon: Receipt, permission: 'contracts.read' },
  { to: '/contracts/renewals', label: 'Renovaciones', icon: CalendarClock, permission: 'contracts.read' },
];
