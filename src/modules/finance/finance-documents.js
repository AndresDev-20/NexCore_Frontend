import { FileText, Receipt } from 'lucide-react';

/**
 * Configuración de los documentos financieros. Las pantallas de cuentas por
 * cobrar (14.3) y por pagar (14.4) son las mismas; cambia lo de aquí.
 */
export const DOCUMENT_KINDS = {
  receivable: {
    kind: 'receivable',
    path: '/finance/receivables',
    icon: FileText,
    singular: 'cuenta por cobrar',
    plural: 'cuentas por cobrar',
    title: 'Cuenta por cobrar',
    newLabel: 'Nueva cuenta por cobrar',
    partyField: 'clientId',
    partyAs: 'client',
    partyLabel: 'Cliente',
    partyPlaceholder: 'Elige el cliente',
    partyLookup: 'clients',
    partyLink: { path: (id) => `/clients/${id}`, permission: 'clients.read' },
    categoryLookup: 'incomeCategories',
    categoryLabel: 'Categoría de ingreso',
    externalLabel: 'N.º de factura electrónica',
    externalHint: 'El número que asignó tu software de facturación (NexCore no la reemplaza).',
    paidLabel: 'Recibido',
    balanceLabel: 'Por cobrar',
    emptyText: 'Registra lo que los clientes le deben a Nexoon: anticipos, entregas, mantenimientos.',
    /** Proyectos que se pueden elegir: los que el cliente compró (Fase 32; el backend lo exige). */
    projectFilter: (project, partyId) => (project.clientIds ?? []).includes(partyId),
    projectHint: 'Solo los proyectos que este cliente compró.',
  },
  payable: {
    kind: 'payable',
    path: '/finance/payables',
    icon: Receipt,
    singular: 'cuenta por pagar',
    plural: 'cuentas por pagar',
    title: 'Cuenta por pagar',
    newLabel: 'Nueva cuenta por pagar',
    partyField: 'vendorId',
    partyAs: 'vendor',
    partyLabel: 'Proveedor',
    partyPlaceholder: 'Elige el proveedor',
    partyLookup: 'vendors',
    partyLink: null, // los proveedores aún no tienen ficha propia
    categoryLookup: 'expenseCategories',
    categoryLabel: 'Categoría de gasto',
    externalLabel: 'N.º de factura del proveedor',
    externalHint: 'La misma factura de un proveedor no se registra dos veces.',
    paidLabel: 'Pagado',
    balanceLabel: 'Por pagar',
    emptyText: 'Registra lo que Nexoon debe a sus proveedores: VPS, licencias, honorarios.',
    /** Un costo puede ser de cualquier proyecto (de un cliente o propio). */
    projectFilter: () => true,
    projectHint: 'El costo queda imputado directamente a este proyecto.',
    /**
     * "Imputar a": un costo va a un proyecto (directo), a un servidor (se
     * reparte entre sus proyectos según el reparto de la fecha) o queda como
     * gasto general. Proyecto y servidor son excluyentes (el backend lo exige).
     */
    serverLink: true,
    /** Al elegir el proveedor se propone su categoría de gasto habitual. */
    defaultCategoryField: 'defaultCategoryId',
    canRecordPaid: true,
  },
};

/** Estados de un documento (mismos valores que el backend). */
export const DOCUMENT_STATUSES = {
  draft: { label: 'Borrador', tone: 'neutral' },
  issued: { label: 'Pendiente', tone: 'primary' },
  partially_paid: { label: 'Abono parcial', tone: 'warning' },
  paid: { label: 'Pagada', tone: 'success' },
  void: { label: 'Anulada', tone: 'danger' },
};

/** Filtros rápidos del listado (status de la API: open y overdue son calculados). */
export const DOCUMENT_VIEWS = [
  { value: 'open', label: 'Abiertas' },
  { value: 'overdue', label: 'Vencidas' },
  { value: 'draft', label: 'Borradores' },
  { value: 'paid', label: 'Pagadas' },
  { value: 'void', label: 'Anuladas' },
  { value: 'all', label: 'Todas' },
];

export const WITHHOLDING_TYPES = {
  income_tax: 'Retención en la fuente',
  vat: 'ReteIVA',
  ica: 'ReteICA',
  other: 'Otra retención',
};

/** IVA general en Colombia: atajo del formulario (el campo sigue siendo editable). */
export const DEFAULT_VAT_PERCENT = 19;

/** Pagos: lo que cambia entre recibos (entradas de clientes) y egresos (salidas a proveedores). */
export const PAYMENT_DIRECTIONS = {
  incoming: {
    direction: 'incoming',
    label: 'Recibo',
    plural: 'recibos',
    newLabel: 'Registrar recibo',
    docKind: 'receivable',
    partyField: 'clientId',
    partyAs: 'client',
    partyLabel: 'Cliente',
    partyPlaceholder: 'Elige el cliente',
    partyLookup: 'clients',
    movement: 'Entró a',
    docsLabel: 'Cuentas por cobrar abiertas',
  },
  outgoing: {
    direction: 'outgoing',
    label: 'Egreso',
    plural: 'egresos',
    newLabel: 'Registrar egreso',
    docKind: 'payable',
    partyField: 'vendorId',
    partyAs: 'vendor',
    partyLabel: 'Proveedor',
    partyPlaceholder: 'Elige el proveedor',
    partyLookup: 'vendors',
    movement: 'Salió de',
    docsLabel: 'Cuentas por pagar abiertas',
  },
};

export const PAYMENT_STATUSES = {
  draft: { label: 'Borrador', tone: 'neutral' },
  confirmed: { label: 'Confirmado', tone: 'success' },
  void: { label: 'Anulado', tone: 'danger' },
};
