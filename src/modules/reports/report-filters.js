/**
 * Filtros de los reportes: cuáles existen, cómo se leen y escriben en la URL
 * y los períodos rápidos. Qué filtros tiene cada reporte lo dice el catálogo.
 */
import { periodRange } from '../finance/finance-period';

/** Todos los filtros que la URL puede llevar, en el orden de la barra. */
export const FILTER_FIELDS = ['dateFrom', 'dateTo', 'clientId', 'vendorId', 'projectId', 'categoryId', 'accountId', 'employeeId', 'userId', 'groupBy'];

/** Filtros que son una lista de selección: su etiqueta y de dónde salen sus opciones. */
export const SELECT_FILTERS = [
  { field: 'clientId', label: 'Cliente', all: 'Todos los clientes' },
  { field: 'vendorId', label: 'Proveedor', all: 'Todos los proveedores' },
  { field: 'projectId', label: 'Proyecto', all: 'Todos los proyectos' },
  { field: 'categoryId', label: 'Categoría', all: 'Todas las categorías' },
  { field: 'accountId', label: 'Cuenta', all: 'Todas las cuentas' },
  { field: 'employeeId', label: 'Colaborador', all: 'Todo el equipo' },
  { field: 'userId', label: 'Usuario', all: 'Todos los usuarios' },
];

/** Filtros presentes en la URL (solo los que el reporte admite). */
export function readFilters(searchParams, report) {
  const filters = {};
  for (const field of FILTER_FIELDS) {
    const value = searchParams.get(field);
    if (value && report.filters.includes(field)) filters[field] = value;
  }
  return filters;
}

/** Períodos rápidos. «12 meses» es el del servidor (sin fechas en la URL). */
export const PERIOD_PRESETS = [
  { value: 'month', label: 'Este mes' },
  { value: 'lastMonth', label: 'Mes anterior' },
  { value: 'quarter', label: 'Trimestre' },
  { value: 'year', label: 'Año' },
  { value: '12m', label: '12 meses' },
  { value: 'custom', label: 'Personalizado' },
];

/** Fechas de un período rápido; null para «12 meses» (lo decide el servidor). */
export function presetRange(preset, today) {
  if (preset === '12m') return null;
  return periodRange(preset, today);
}

/** Qué período rápido corresponde a las fechas actuales (o «Personalizado»). */
export function detectPreset(filters, today) {
  if (!filters.dateFrom && !filters.dateTo) return '12m';
  for (const preset of ['month', 'lastMonth', 'quarter', 'year']) {
    const range = periodRange(preset, today);
    if (range.dateFrom === filters.dateFrom && range.dateTo === filters.dateTo) return preset;
  }
  return 'custom';
}

/** Opciones de cada lista a partir de /lookups/reports. */
export function selectOptions(field, lookups, report) {
  if (!lookups) return [];
  const archived = (item) => (item.isArchived || item.isActive === false ? ' (archivado)' : '');
  switch (field) {
    case 'clientId':
      return (lookups.clients ?? []).map((c) => ({ value: c.id, label: `${c.name}${archived(c)}` }));
    case 'vendorId':
      return (lookups.vendors ?? []).map((v) => ({ value: v.id, label: `${v.name}${archived(v)}` }));
    case 'projectId':
      return (lookups.projects ?? []).map((p) => ({ value: p.id, label: `${p.code} · ${p.name}${archived(p)}` }));
    case 'userId':
      return (lookups.users ?? []).map((u) => ({ value: u.id, label: `${u.fullName}${u.isActive ? '' : ' (inactivo)'}` }));
    case 'employeeId':
      return (lookups.employees ?? []).map((e) => ({ value: e.id, label: `${e.fullName}${e.isActive ? '' : ' (inactivo)'}` }));
    case 'accountId':
      return (lookups.accounts ?? []).map((a) => ({ value: a.id, label: `${a.name} · ${a.currencyCode}${a.isActive === false ? ' (inactiva)' : ''}` }));
    case 'categoryId': {
      // Ingresos se filtran con categorías de ingreso y gastos con las de gasto;
      // el reporte lo indica con su tercero (cliente o proveedor). Los gastos
      // personales (Fase 31), con sus categorías.
      const list = report.key === 'personal-expenses' ? lookups.personalCategories : report.filters.includes('vendorId') ? lookups.expenseCategories : report.filters.includes('clientId') ? lookups.incomeCategories : [...(lookups.incomeCategories ?? []), ...(lookups.expenseCategories ?? [])];
      const byId = new Map((list ?? []).map((c) => [c.id, c]));
      return (list ?? [])
        .map((c) => ({ value: c.id, label: `${c.parentId && byId.get(c.parentId) ? `${byId.get(c.parentId).name} › ` : ''}${c.name}${c.isActive === false ? ' (inactiva)' : ''}` }))
        .sort((a, b) => a.label.localeCompare(b.label, 'es'));
    }
    default:
      return [];
  }
}

/** ¿El reporte no tiene período (corte a hoy)? */
export const isSnapshot = (report) => !report.filters.includes('dateFrom');
