import {
  ArrowDownLeft, ArrowUpRight, BarChart3, Clock, HandCoins, Receipt, Repeat, Server, ShieldCheck, TrendingUp, Users, Wallet,
} from 'lucide-react';

/** Textos e íconos del módulo Reportes. Un reporte nuevo sin ícono usa el genérico. */

const ICONS = {
  income: ArrowDownLeft,
  expenses: ArrowUpRight,
  cashflow: Wallet,
  'receivables-aging': HandCoins,
  'payables-aging': Receipt,
  'project-profitability': TrendingUp,
  'client-profitability': Users,
  'infrastructure-costs': Server,
  'recurring-services': Repeat,
  productivity: Clock,
  'audit-log': ShieldCheck,
};

export const reportIcon = (key) => ICONS[key] ?? BarChart3;

/** Grupos del catálogo, en orden. */
export const REPORT_CATEGORIES = [
  { value: 'financial', label: 'Financieros', description: 'Lo facturado, lo cobrado, lo que se debe y la rentabilidad.' },
  { value: 'operational', label: 'Operativos', description: 'El trabajo del equipo.' },
  { value: 'control', label: 'Control', description: 'Quién hizo qué y cuándo, con los eventos de seguridad.' },
];

/** «Por mes, categoría, cliente o proyecto». */
export function groupByText(groupBy) {
  if (!groupBy?.options?.length) return null;
  const labels = groupBy.options.map((o) => o.label.toLowerCase());
  const last = labels.pop();
  return `Por ${labels.length ? `${labels.join(', ')} o ${last}` : last}`;
}

/** ¿El reporte tiene período o es un corte a hoy? */
export const periodText = (report) => (report.filters.includes('dateFrom') ? 'Por período' : 'Corte a hoy');
