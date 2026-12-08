import { Mail, MessageCircle, NotebookPen, Phone, Users } from 'lucide-react';

/** Textos en español de los valores que maneja la API de clientes. */

export const CLIENT_TYPES = [
  { value: 'company', label: 'Empresa' },
  { value: 'person', label: 'Persona natural' },
];

export const TAX_ID_TYPES = [
  { value: 'NIT', label: 'NIT' },
  { value: 'CC', label: 'Cédula de ciudadanía' },
  { value: 'CE', label: 'Cédula de extranjería' },
  { value: 'PASSPORT', label: 'Pasaporte' },
  { value: 'FOREIGN_TAX_ID', label: 'Identificación fiscal extranjera' },
  { value: 'OTHER', label: 'Otro' },
];

export const CLIENT_STATUSES = {
  prospect: { label: 'Prospecto', tone: 'warning' },
  client: { label: 'Cliente', tone: 'success' },
  inactive: { label: 'Inactivo', tone: 'neutral' },
};

export const CLIENT_SOURCES = [
  { value: 'referral', label: 'Referido' },
  { value: 'website', label: 'Sitio web' },
  { value: 'social', label: 'Redes sociales' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'event', label: 'Evento' },
  { value: 'outbound', label: 'Prospección directa' },
  { value: 'other', label: 'Otro' },
];

export const sourceLabel = (value) => CLIENT_SOURCES.find((s) => s.value === value)?.label ?? value;

/** "NIT 900123456-8", "CC 1020304050" */
export function formatTaxId(client) {
  if (!client?.taxId) return '';
  const short = client.taxIdType === 'FOREIGN_TAX_ID' ? 'ID' : client.taxIdType === 'PASSPORT' ? 'Pasaporte' : client.taxIdType;
  return `${short} ${client.taxId}${client.taxIdDv ? `-${client.taxIdDv}` : ''}`;
}

/* Oportunidades */

export const OPPORTUNITY_STAGES = {
  new: { label: 'Nueva', tone: 'neutral', probability: 10 },
  contacted: { label: 'Contacto inicial', tone: 'primary', probability: 20 },
  proposal: { label: 'Propuesta / cotización', tone: 'primary', probability: 50 },
  negotiation: { label: 'Negociación', tone: 'warning', probability: 75 },
  won: { label: 'Ganada', tone: 'success', probability: 100 },
  lost: { label: 'Perdida', tone: 'danger', probability: 0 },
};

export const OPEN_STAGES = ['new', 'contacted', 'proposal', 'negotiation'];

/* Actividades */

export const ACTIVITY_TYPES = [
  { value: 'call', label: 'Llamada' },
  { value: 'meeting', label: 'Reunión' },
  { value: 'email', label: 'Correo' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'note', label: 'Nota' },
];

/** Icono de cada tipo de actividad. */
export const ACTIVITY_ICONS = { call: Phone, meeting: Users, email: Mail, whatsapp: MessageCircle, note: NotebookPen };

export const activityTypeLabel = (value) => ACTIVITY_TYPES.find((t) => t.value === value)?.label ?? value;

export const ACTIVITY_STATUSES = {
  pending: { label: 'Pendiente', tone: 'primary' },
  overdue: { label: 'Vencida', tone: 'danger' },
  done: { label: 'Realizada', tone: 'success' },
};
