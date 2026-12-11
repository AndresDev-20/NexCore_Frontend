import {
  Activity,
  ArrowLeftRight,
  BadgeCheck,
  Banknote,
  Boxes,
  Briefcase,
  CalendarDays,
  Clock,
  FileText,
  Globe,
  HandCoins,
  KeyRound,
  Landmark,
  ListChecks,
  Package,
  Receipt,
  Repeat,
  ScrollText,
  Server,
  ServerCog,
  Store,
  Wallet,
  Building2,
  CalendarClock,
  Contact,
  FolderKanban,
  Flag,
  Rocket,
  UsersRound,
  Coins,
  CreditCard,
  FileClock,
  ShieldCheck,
  SlidersHorizontal,
  Tags,
  TrendingUp,
  UserRound,
  Users,
  Coffee,
  Sprout,
} from 'lucide-react';
import { formatDateOnly, formatDateTime, formatRate } from '../../../../utils/format';

/**
 * Traducción del registro de auditoría a lenguaje de negocio.
 * Cuando un módulo nuevo empiece a auditar, se agregan aquí su entidad,
 * sus acciones y sus campos.
 */

export const ENTITY_TYPES = {
  company: { label: 'Empresa', icon: Building2 },
  company_settings: { label: 'Preferencias', icon: SlidersHorizontal },
  currency: { label: 'Monedas', icon: Coins },
  exchange_rate: { label: 'Tasas de cambio', icon: TrendingUp },
  category: { label: 'Categorías', icon: Tags },
  payment_method: { label: 'Métodos de pago', icon: CreditCard },
  user: { label: 'Usuarios', icon: UserRound },
  role: { label: 'Roles', icon: ShieldCheck },
  employee: { label: 'Equipo', icon: Users },
  client: { label: 'Clientes', icon: Building2 },
  client_contact: { label: 'Contactos de clientes', icon: Contact },
  opportunity: { label: 'Oportunidades', icon: Briefcase },
  client_activity: { label: 'Actividades comerciales', icon: CalendarClock },
  project: { label: 'Proyectos', icon: FolderKanban },
  project_member: { label: 'Equipo de proyectos', icon: UsersRound },
  project_milestone: { label: 'Entregas de proyectos', icon: Flag },
  project_version: { label: 'Versiones de proyectos', icon: Rocket },
  vendor: { label: 'Proveedores', icon: Store },
  financial_account: { label: 'Cuentas financieras', icon: Landmark },
  receivable: { label: 'Cuentas por cobrar', icon: HandCoins },
  payable: { label: 'Cuentas por pagar', icon: Receipt },
  payment: { label: 'Pagos', icon: Wallet },
  account_transfer: { label: 'Traslados', icon: ArrowLeftRight },
  server: { label: 'Servidores', icon: Server },
  domain: { label: 'Dominios', icon: Globe },
  infrastructure_service: { label: 'Servicios de infraestructura', icon: ServerCog },
  contract: { label: 'Contratos', icon: ScrollText },
  recurring_service: { label: 'Servicios recurrentes', icon: Repeat },
  task: { label: 'Tareas', icon: ListChecks },
  time_entry: { label: 'Horas', icon: Clock },
  document: { label: 'Documentos', icon: FileText },
  calendar_event: { label: 'Calendario', icon: CalendarDays },
  product: { label: 'Productos', icon: Package },
  product_plan: { label: 'Precios de productos', icon: Banknote },
  product_manifest: { label: 'Manifiestos', icon: Boxes },
  product_installation: { label: 'Instalaciones', icon: KeyRound },
  license: { label: 'Licencias', icon: BadgeCheck },
  report: { label: 'Reportes', icon: FileText },
  monitored_site: { label: 'Sitios monitoreados', icon: Activity },
  owner_withdrawal: { label: 'Gastos personales', icon: Wallet },
  coffee_lot: { label: 'NexCoffe: lotes', icon: Sprout },
  coffee_investment: { label: 'NexCoffe: inversiones', icon: Coffee },
  coffee_care_plan: { label: 'NexCoffe: plan de labores', icon: CalendarClock },
  coffee_picker: { label: 'NexCoffe: recolectores', icon: Coffee },
  coffee_picking_price: { label: 'NexCoffe: precio del kilo', icon: Coffee },
  coffee_weighing: { label: 'NexCoffe: pesajes', icon: Coffee },
  coffee_payroll: { label: 'NexCoffe: pagos a recolectores', icon: Coffee },
  coffee_dry_batch: { label: 'NexCoffe: entradas a bodega', icon: Coffee },
  coffee_sale: { label: 'NexCoffe: ventas de café', icon: Coffee },
};

/** El registro afectado, con artículo, para las frases genéricas. */
const ENTITY_NOUNS = {
  vendor: 'un proveedor',
  financial_account: 'una cuenta financiera',
  receivable: 'una cuenta por cobrar',
  payable: 'una cuenta por pagar',
  payment: 'un pago',
  account_transfer: 'un traslado entre cuentas',
  server: 'un servidor',
  domain: 'un dominio',
  infrastructure_service: 'un servicio de infraestructura',
  contract: 'un contrato',
  recurring_service: 'un servicio recurrente',
  task: 'una tarea',
  time_entry: 'un registro de horas',
  document: 'un documento',
  calendar_event: 'un evento del calendario',
  product: 'un producto',
  product_plan: 'un precio de plan',
  product_manifest: 'un manifiesto',
  product_installation: 'una instalación',
  license: 'una licencia',
  report: 'un reporte',
  monitored_site: 'un sitio monitoreado',
  owner_withdrawal: 'un gasto personal',
  coffee_lot: 'un lote de café',
  coffee_investment: 'una inversión en el café',
  coffee_care_plan: 'una labor del plan',
  coffee_picker: 'un recolector',
  coffee_picking_price: 'el precio del kilo recogido',
  coffee_weighing: 'un pesaje',
  coffee_payroll: 'una planilla de recolectores',
  coffee_dry_batch: 'una entrada de café seco',
  coffee_sale: 'una venta de café',
  server_monitor: 'el agente de monitoreo de un servidor',
};

/** Verbo de cada sufijo de acción («receivable.voided» → «anuló»). */
const ACTION_VERBS = {
  created: 'creó',
  updated: 'modificó',
  deleted: 'eliminó',
  issued: 'emitió',
  voided: 'anuló',
  confirmed: 'confirmó',
  allocated: 'aplicó',
  archived: 'archivó',
  unarchived: 'desarchivó',
  restored: 'restauró',
  cancelled: 'canceló',
  activated: 'activó',
  deactivated: 'desactivó',
  reactivated: 'reactivó',
  suspended: 'suspendió',
  resumed: 'reanudó',
  paused: 'pausó',
  ended: 'finalizó',
  completed: 'completó',
  reopened: 'reabrió',
  retired: 'retiró',
  revoked: 'revocó',
  moved: 'movió',
  assigned: 'asignó',
  subscribed: 'suscribió',
  received: 'recibió',
  commented: 'comentó',
  comment_edited: 'editó un comentario de',
  comment_deleted: 'eliminó un comentario de',
  billed: 'generó el cobro de',
  period_reopened: 'reabrió un período de',
  secret_rotated: 'rotó el secreto de',
  credentials_rotated: 'rotó la credencial de',
  version_added: 'agregó una versión a',
  plan_changed: 'cambió el plan de',
  allocation_changed: 'cambió la distribución de costos de',
  exported: 'exportó',
};

/** Cambios automáticos de estado de las licencias (los hace el sistema, no una persona). */
const LICENSE_AUTO = {
  'license.auto_active': 'reactivó automáticamente una licencia',
  'license.auto_past_due': 'marcó una licencia con pago vencido',
  'license.auto_suspended': 'suspendió automáticamente una licencia',
};

/**
 * Frase genérica a partir de la acción, sin valores (la actividad reciente del
 * Dashboard no los recibe). Null si la entidad o el verbo no se conocen.
 */
export function genericAction(log) {
  if (LICENSE_AUTO[log.action]) return LICENSE_AUTO[log.action];
  const [entity, ...rest] = log.action.split('.');
  const verb = ACTION_VERBS[rest.join('.')];
  const noun = ENTITY_NOUNS[entity];
  return verb && noun ? `${verb} ${noun}` : null;
}

/**
 * Eventos de seguridad (Fase 29): texto y gravedad. `alert` marca los que
 * merecen atención (intentos fallidos, bloqueos, sesión reutilizada).
 */
export const SECURITY_EVENTS = {
  'auth.login_succeeded': { text: 'inició sesión', alert: false },
  'auth.login_failed': { text: 'falló al iniciar sesión', alert: true },
  'auth.account_locked': { text: 'quedó con la cuenta bloqueada por intentos fallidos', alert: true },
  'auth.login_blocked': { text: 'intentó iniciar sesión con la cuenta bloqueada', alert: true },
  'auth.login_denied': { text: 'intentó iniciar sesión con el usuario o la empresa desactivados', alert: true },
  'auth.logout': { text: 'cerró sesión', alert: false },
  'auth.password_changed': { text: 'cambió su contraseña', alert: false },
  'auth.session_reuse_detected': { text: 'tuvo una sesión reutilizada: se cerraron todas sus sesiones', alert: true },
  'user.password_reset': { text: 'restableció la contraseña de un usuario', alert: false },
};

export const isSecurityEvent = (action) => Boolean(SECURITY_EVENTS[action]);

/**
 * Módulos para filtrar la auditoría: cada uno agrupa sus tipos de registro
 * (se envían como entityTypes).
 */
export const AUDIT_MODULES = [
  { value: 'settings', label: 'Configuración', types: ['company', 'company_settings', 'currency', 'exchange_rate', 'category', 'payment_method'] },
  { value: 'access', label: 'Usuarios, roles y seguridad', types: ['user', 'role'] },
  { value: 'team', label: 'Equipo', types: ['employee'] },
  { value: 'crm', label: 'Clientes y CRM', types: ['client', 'client_contact', 'opportunity', 'client_activity'] },
  { value: 'projects', label: 'Proyectos', types: ['project', 'project_member', 'project_milestone', 'project_version'] },
  { value: 'finance', label: 'Finanzas', types: ['vendor', 'financial_account', 'receivable', 'payable', 'payment', 'account_transfer', 'owner_withdrawal'] },
  { value: 'infrastructure', label: 'Infraestructura', types: ['server', 'domain', 'infrastructure_service', 'monitored_site'] },
  { value: 'contracts', label: 'Contratos', types: ['contract', 'recurring_service'] },
  { value: 'tasks', label: 'Tareas y horas', types: ['task', 'time_entry'] },
  { value: 'documents', label: 'Documentos y calendario', types: ['document', 'calendar_event'] },
  { value: 'products', label: 'Productos y licencias', types: ['product', 'product_plan', 'product_manifest', 'product_installation', 'license'] },
  { value: 'reports', label: 'Reportes', types: ['report'] },
  { value: 'coffee', label: 'NexCoffe', types: ['coffee_lot', 'coffee_investment', 'coffee_care_plan', 'coffee_picker', 'coffee_picking_price', 'coffee_weighing', 'coffee_payroll', 'coffee_dry_batch', 'coffee_sale'] },
];

export function entityInfo(entityType) {
  return ENTITY_TYPES[entityType] ?? { label: entityType, icon: FileClock };
}

/** Frase que describe la acción. `log` permite usar el nombre del registro. */
export function describeAction(log) {
  const name = log.newValues?.name ?? log.oldValues?.name;
  const named = (text) => (name ? `${text} "${name}"` : text);
  const rateLabel = () => {
    const values = log.newValues ?? {};
    if (values.currencyCode && values.effectiveDate) {
      return `de ${values.currencyCode} vigente desde ${formatDateOnly(values.effectiveDate)}`;
    }
    return '';
  };

  if (SECURITY_EVENTS[log.action]) return SECURITY_EVENTS[log.action].text;
  switch (log.action) {
    case 'company.updated':
      return 'actualizó los datos de la empresa';
    case 'company_settings.updated':
      return 'actualizó las preferencias';
    case 'currency.enabled':
      return `activó la moneda ${log.entityId}`;
    case 'currency.disabled':
      return `desactivó la moneda ${log.entityId}`;
    case 'exchange_rate.created':
      return `registró una tasa de cambio ${rateLabel()}`.trim();
    case 'exchange_rate.updated':
      return 'corrigió una tasa de cambio';
    case 'category.created':
      return named('creó la categoría');
    case 'category.updated':
      return named('modificó una categoría');
    case 'payment_method.created':
      return named('creó el método de pago');
    case 'payment_method.updated':
      return named('modificó un método de pago');
    case 'user.created': {
      const who = log.newValues?.fullName;
      return who ? `creó el usuario "${who}"` : 'creó un usuario';
    }
    case 'user.updated':
      return 'modificó un usuario';
    case 'user.password_reset':
      return 'restableció la contraseña de un usuario';
    case 'role.created':
      return named('creó el rol');
    case 'role.updated':
      return named('modificó un rol');
    case 'role.deleted':
      return named('eliminó el rol');
    case 'employee.created': {
      const who = log.newValues?.fullName;
      return who ? `registró al colaborador "${who}"` : 'registró un colaborador';
    }
    case 'employee.updated':
      return 'modificó un colaborador';
    case 'client.created':
      return named(log.newValues?.status === 'client' ? 'registró el cliente' : 'registró el prospecto');
    case 'client.updated':
      return log.newValues?.status === 'client' && log.oldValues?.status ? 'convirtió en cliente' : 'modificó un cliente';
    case 'client.archived':
      return 'archivó un cliente';
    case 'client.unarchived':
      return 'desarchivó un cliente';
    case 'client_contact.created': {
      const who = log.newValues?.fullName;
      return who ? `agregó el contacto "${who}"` : 'agregó un contacto';
    }
    case 'client_contact.updated':
      return 'modificó un contacto';
    case 'client_contact.deleted': {
      const who = log.oldValues?.fullName;
      return who ? `eliminó el contacto "${who}"` : 'eliminó un contacto';
    }
    case 'opportunity.created': {
      const title = log.newValues?.title;
      return title ? `creó la oportunidad "${title}"` : 'creó una oportunidad';
    }
    case 'opportunity.updated':
      return 'modificó una oportunidad';
    case 'opportunity.stage_changed':
      return 'movió una oportunidad de etapa';
    case 'opportunity.won':
      return 'ganó una oportunidad';
    case 'opportunity.lost':
      return 'marcó una oportunidad como perdida';
    case 'opportunity.reopened':
      return 'reabrió una oportunidad';
    case 'opportunity.deleted': {
      const title = log.oldValues?.title;
      return title ? `eliminó la oportunidad "${title}"` : 'eliminó una oportunidad';
    }
    case 'client_activity.created': {
      const subject = log.newValues?.subject;
      return subject ? `registró la actividad "${subject}"` : 'registró una actividad';
    }
    case 'client_activity.updated':
      return 'modificó una actividad';
    case 'client_activity.completed':
      return 'completó una actividad';
    case 'client_activity.deleted':
      return 'eliminó una actividad';
    case 'project.created': {
      const { code, name: projectName } = log.newValues ?? {};
      return code ? `creó el proyecto ${code} "${projectName}"` : 'creó un proyecto';
    }
    case 'project.updated':
      return 'modificó un proyecto';
    case 'project.status_changed':
      return 'cambió el estado de un proyecto';
    case 'project.archived':
      return 'archivó un proyecto';
    case 'project.unarchived':
      return 'desarchivó un proyecto';
    case 'project_member.added': {
      const who = log.newValues?.fullName;
      return who ? `agregó a ${who} al equipo de un proyecto` : 'agregó un miembro a un proyecto';
    }
    case 'project_member.updated':
      return 'cambió el rol de un miembro del proyecto';
    case 'project_member.removed':
      return 'retiró a un miembro de un proyecto';
    case 'project_milestone.created': {
      const title = log.newValues?.title;
      return title ? `programó la entrega "${title}"` : 'programó una entrega';
    }
    case 'project_milestone.updated':
      return 'modificó una entrega';
    case 'project_milestone.delivered':
      return 'marcó una entrega como entregada';
    case 'project_milestone.cancelled':
      return 'canceló una entrega';
    case 'project_milestone.reopened':
      return 'reabrió una entrega';
    case 'project_version.created': {
      const version = log.newValues?.version;
      return version ? `publicó la versión ${version}` : 'publicó una versión';
    }
    case 'project_version.updated':
      return 'corrigió una versión';
    default:
      return genericAction(log) ?? log.action;
  }
}

const FIELD_LABELS = {
  name: 'Nombre',
  fullName: 'Nombre completo',
  username: 'Usuario',
  status: 'Estado',
  roles: 'Roles',
  permissions: 'Permisos',
  slug: 'Identificador',
  documentType: 'Tipo de documento',
  documentNumber: 'Documento',
  position: 'Cargo',
  employmentType: 'Vinculación',
  hireDate: 'Fecha de ingreso',
  endDate: 'Fecha de retiro',
  hourlyCost: 'Costo por hora',
  userId: 'Usuario vinculado',
  legalName: 'Razón social',
  taxIdType: 'Tipo de identificación',
  taxId: 'Identificación',
  taxIdDv: 'Dígito de verificación',
  countryCode: 'País',
  address: 'Dirección',
  city: 'Ciudad',
  phone: 'Teléfono',
  email: 'Correo',
  website: 'Sitio web',
  timezone: 'Zona horaria',
  defaultPaymentTermsDays: 'Plazo de pago (días)',
  fiscalYearStartMonth: 'Inicio del año fiscal',
  projectCodePrefix: 'Prefijo de proyectos',
  contractCodePrefix: 'Prefijo de contratos',
  receivableCodePrefix: 'Prefijo de cuentas por cobrar',
  payableCodePrefix: 'Prefijo de cuentas por pagar',
  isActive: 'Estado',
  currencyCode: 'Moneda',
  baseCurrency: 'Moneda base',
  rate: 'Tasa',
  effectiveDate: 'Vigente desde',
  notes: 'Nota',
  type: 'Tipo',
  parentId: 'Categoría padre',
  description: 'Descripción',
  sortOrder: 'Orden',
  isSystem: 'De sistema',
  id: 'Identificador',
  tradeName: 'Nombre comercial',
  source: 'Origen',
  ownerUserId: 'Responsable',
  becameClientAt: 'Cliente desde',
  archived: 'Archivado',
  jobTitle: 'Cargo',
  isPrimary: 'Contacto principal',
  clientId: 'Cliente',
  title: 'Título',
  stage: 'Etapa',
  estimatedAmount: 'Valor estimado',
  probability: 'Probabilidad',
  expectedCloseDate: 'Cierre estimado',
  closedAt: 'Fecha de cierre',
  lostReason: 'Motivo de pérdida',
  opportunityId: 'Oportunidad',
  contactId: 'Contacto',
  subject: 'Asunto',
  details: 'Detalle',
  outcome: 'Resultado',
  scheduledAt: 'Programada para',
  completedAt: 'Realizada',
  assignedUserId: 'Responsable',
  code: 'Código',
  category: 'Categoría',
  priority: 'Prioridad',
  managerEmployeeId: 'Responsable',
  startDate: 'Inicio',
  estimatedDeliveryDate: 'Entrega estimada',
  actualDeliveryDate: 'Entrega real',
  technologies: 'Tecnologías',
  repositoryUrl: 'Repositorio',
  productionUrl: 'URL de producción',
  developmentPrice: 'Precio de desarrollo',
  projectId: 'Proyecto',
  employeeId: 'Colaborador',
  role: 'Rol',
  joinedAt: 'Entrada',
  leftAt: 'Salida',
  dueDate: 'Fecha estimada',
  deliveredAt: 'Entregada',
  version: 'Versión',
  environment: 'Ambiente',
  releasedAt: 'Publicada',
};

const VALUE_LABELS = {
  type: {
    income: 'Ingreso',
    expense: 'Gasto',
    bank_transfer: 'Transferencia bancaria',
    cash: 'Efectivo',
    card: 'Tarjeta',
    digital_wallet: 'Billetera digital',
    online_payment: 'Pago en línea',
    other: 'Otro',
    company: 'Empresa',
    person: 'Persona natural',
    call: 'Llamada',
    meeting: 'Reunión',
    email: 'Correo',
    whatsapp: 'WhatsApp',
    note: 'Nota',
  },
  isActive: { true: 'Activo', false: 'Inactivo' },
  status: {
    active: 'Activo',
    inactive: 'Inactivo',
    prospect: 'Prospecto',
    client: 'Cliente',
    idea: 'Idea',
    quotation: 'Cotización',
    approved: 'Aprobado',
    development: 'Desarrollo',
    testing: 'Pruebas',
    production: 'Producción',
    maintenance: 'Mantenimiento',
    suspended: 'Suspendido',
    finished: 'Finalizado',
    cancelled: 'Cancelado',
    pending: 'Pendiente',
    delivered: 'Entregada',
  },
  category: {
    custom_software: 'Software a la medida',
    business_system: 'Sistema empresarial',
    automation: 'Automatización',
    ai_chatbot: 'IA / chatbot',
    integration_api: 'Integración / API',
    whatsapp: 'WhatsApp Business',
    website: 'Sitio web',
    own_product: 'Producto propio',
    other: 'Otro',
  },
  priority: { low: 'Baja', medium: 'Media', high: 'Alta', critical: 'Crítica' },
  environment: { production: 'Producción', staging: 'Staging', development: 'Desarrollo' },
  stage: {
    new: 'Nueva',
    contacted: 'Contacto inicial',
    proposal: 'Propuesta / cotización',
    negotiation: 'Negociación',
    won: 'Ganada',
    lost: 'Perdida',
  },
  source: {
    referral: 'Referido',
    website: 'Sitio web',
    social: 'Redes sociales',
    whatsapp: 'WhatsApp',
    event: 'Evento',
    outbound: 'Prospección directa',
    other: 'Otro',
  },
  archived: { true: 'Sí', false: 'No' },
  isPrimary: { true: 'Sí', false: 'No' },
  employmentType: { employee: 'Empleado', contractor: 'Contratista', freelance: 'Freelance' },
  isSystem: { true: 'Sí', false: 'No' },
};

const MONTHS = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat('es-CO', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, i, 1)))
);

/** Campos que no aportan al lector (identificadores internos). */
const HIDDEN_FIELDS = new Set([
  'id', 'parentId', 'userId', 'clientId', 'ownerUserId', 'opportunityId', 'contactId', 'assignedUserId',
  'managerEmployeeId', 'projectId', 'employeeId',
]);

export function fieldLabel(field) {
  return FIELD_LABELS[field] ?? field;
}

export function formatAuditValue(field, value) {
  if (value === null || value === undefined || value === '') return null;
  if (VALUE_LABELS[field]?.[String(value)]) return VALUE_LABELS[field][String(value)];
  if (field === 'rate') return formatRate(value);
  if ([
    'effectiveDate', 'hireDate', 'endDate', 'becameClientAt', 'expectedCloseDate', 'closedAt', 'startDate',
    'estimatedDeliveryDate', 'actualDeliveryDate', 'joinedAt', 'leftAt', 'dueDate', 'deliveredAt', 'releasedAt',
  ].includes(field)) {
    return formatDateOnly(value);
  }
  if (field === 'scheduledAt' || field === 'completedAt') return formatDateTime(value);
  if (field === 'estimatedAmount') return formatRate(value);
  if (field === 'developmentPrice') return value === '•••' ? 'Oculto (sin permiso)' : formatRate(value);
  if (field === 'probability') return `${value} %`;
  if (field === 'hourlyCost') return value === '•••' ? 'Oculto (sin permiso)' : formatRate(value);
  if (field === 'fiscalYearStartMonth') return MONTHS[Number(value) - 1] ?? String(value);
  if (typeof value === 'boolean') return value ? 'Sí' : 'No';
  if (Array.isArray(value)) return value.length ? value.join(', ') : null;
  return String(value);
}

/** Filas "campo / antes / después" de un registro. */
export function auditChanges(log) {
  const fields = new Set([...Object.keys(log.oldValues ?? {}), ...Object.keys(log.newValues ?? {})]);
  return [...fields]
    .filter((field) => !HIDDEN_FIELDS.has(field))
    .map((field) => ({
      field,
      label: fieldLabel(field),
      before: log.oldValues ? formatAuditValue(field, log.oldValues[field]) : undefined,
      after: log.newValues ? formatAuditValue(field, log.newValues[field]) : undefined,
    }));
}
