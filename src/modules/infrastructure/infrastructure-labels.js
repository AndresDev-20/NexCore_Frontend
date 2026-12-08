import {
  Activity, Archive, Boxes, Cloud, Database, Globe, HardDrive, Layers, Mail, Package, Plug, Server, ShieldCheck,
} from 'lucide-react';

/** Textos del módulo Infraestructura (mismos valores que el backend). */

export const SERVER_KINDS = {
  vps: { label: 'VPS' },
  dedicated: { label: 'Dedicado' },
  shared_hosting: { label: 'Hosting compartido' },
  cloud: { label: 'Nube' },
  other: { label: 'Otro' },
};

/** Servidores y servicios comparten estados. */
export const ASSET_STATUSES = {
  active: { label: 'Activo', tone: 'success' },
  suspended: { label: 'Suspendido', tone: 'warning' },
  cancelled: { label: 'Cancelado', tone: 'neutral' },
};

export const DOMAIN_STATUSES = {
  active: { label: 'Activo', tone: 'success' },
  transferred: { label: 'Transferido', tone: 'neutral' },
  cancelled: { label: 'Cancelado', tone: 'neutral' },
};

/** Un dominio activo con vencimiento pasado se muestra como vencido (lo calcula el backend). */
export const EXPIRED_DOMAIN = { label: 'Vencido', tone: 'danger' };

export const SERVICE_TYPES = {
  ssl_certificate: { label: 'Certificado SSL', icon: ShieldCheck },
  database: { label: 'Base de datos', icon: Database },
  storage: { label: 'Almacenamiento', icon: HardDrive },
  backup: { label: 'Backups', icon: Archive },
  api: { label: 'API', icon: Plug },
  email: { label: 'Correo', icon: Mail },
  saas: { label: 'SaaS', icon: Cloud },
  hosting: { label: 'Hosting', icon: Boxes },
  monitoring: { label: 'Monitoreo', icon: Activity },
  other: { label: 'Otro', icon: Package },
};

export const serviceType = (type) => SERVICE_TYPES[type] ?? SERVICE_TYPES.other;

/** Periodicidad del precio contratado. */
export const BILLING_CYCLES = {
  monthly: { label: 'Mensual', short: '/mes' },
  quarterly: { label: 'Trimestral', short: '/trimestre' },
  semiannual: { label: 'Semestral', short: '/semestre' },
  annual: { label: 'Anual', short: '/año' },
  other: { label: 'Otra', short: '' },
};

/** Qué se renueva, en la lista de renovaciones próximas. */
export const RENEWAL_KINDS = {
  server: { label: 'Servidor', icon: Server, path: '/infrastructure/servers' },
  domain: { label: 'Dominio', icon: Globe, path: '/infrastructure/domains' },
  service: { label: 'Servicio', icon: Layers, path: '/infrastructure/services' },
};

/** "Vence hoy" · "En 12 días" · "Venció hace 3 días" */
export function daysLeftText(daysLeft) {
  if (daysLeft === 0) return 'Vence hoy';
  if (daysLeft === 1) return 'Mañana';
  if (daysLeft > 1) return `En ${daysLeft} días`;
  return daysLeft === -1 ? 'Venció ayer' : `Venció hace ${-daysLeft} días`;
}

/** Tono según lo cerca que está la fecha. */
export function daysLeftTone(daysLeft) {
  if (daysLeft < 0) return 'danger';
  if (daysLeft <= 7) return 'warning';
  if (daysLeft <= 30) return 'primary';
  return 'neutral';
}

/** Ayuda fija del campo "Dónde están las credenciales" (NexCore no guarda contraseñas). */
export const CREDENTIALS_HINT =
  'Escribe solo dónde están (por ejemplo, "Bitwarden › Servidores › VPS 1"). NexCore no guarda contraseñas, llaves ni tokens.';

/** ¿El texto decimal es cero? Sin convertir a número. */
export const isZero = (amount) => !amount || /^-?0+(\.0+)?$/.test(String(amount).trim());

/** "COP 360.000,00 /trimestre" o null si no hay precio (o no se puede ver). */
export function priceText(record, formatMoney) {
  if (!record?.contractPrice) return null;
  const cycle = BILLING_CYCLES[record.billingCycle];
  return `${formatMoney(record.contractPrice, record.currencyCode)}${cycle?.short ? ` ${cycle.short}` : ''}`;
}

/** "4 vCPU · 8 GB RAM · 160 GB · 4 TB" (solo lo registrado). */
export function resourcesText(server, formatNumber) {
  const parts = [];
  if (server.cpuCores) parts.push(`${server.cpuCores} vCPU`);
  if (server.ramGb) parts.push(`${formatNumber(server.ramGb)} GB RAM`);
  if (server.storageGb) parts.push(`${formatNumber(server.storageGb)} GB disco`);
  if (server.bandwidthTb) parts.push(`${formatNumber(server.bandwidthTb)} TB transf.`);
  return parts.join(' · ');
}
