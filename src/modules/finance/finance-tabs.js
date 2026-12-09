import { ArrowLeftRight, FileText, HandCoins, LayoutDashboard, Receipt, Truck, Wallet } from 'lucide-react';

/**
 * Pestañas del módulo Finanzas. Se agregan a medida que se construyen
 * (Fase 14).
 * `permission`: la pestaña solo aparece con ese permiso.
 */
export const FINANCE_TABS = [
  { to: '/finance', label: 'Resumen', icon: LayoutDashboard, end: true, permission: 'finance.read' },
  { to: '/finance/receivables', label: 'Por cobrar', icon: FileText, permission: 'finance.read' },
  { to: '/finance/payables', label: 'Por pagar', icon: Receipt, permission: 'finance.read' },
  // Fase 31: gastos personales y del negocio en una pantalla.
  { to: '/finance/expenses', label: 'Gastos', icon: HandCoins, permission: 'finance.read' },
  { to: '/finance/payments', label: 'Pagos', icon: ArrowLeftRight, permission: 'finance.read' },
  { to: '/finance/accounts', label: 'Cuentas', icon: Wallet, permission: 'finance.read' },
  { to: '/finance/vendors', label: 'Proveedores', icon: Truck, permission: 'finance.read' },
];
