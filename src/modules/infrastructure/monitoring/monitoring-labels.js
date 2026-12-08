/**
 * Etiquetas y formatos del monitoreo (Fase 29). Los estados siempre llevan
 * texto además del color (nunca solo color).
 */

export const SITE_STATUS = {
  up: { label: 'En línea', tone: 'success' },
  down: { label: 'Caído', tone: 'danger' },
  unknown: { label: 'Sin datos', tone: 'neutral' },
  paused: { label: 'Pausado', tone: 'neutral' },
};

export const AGENT_STATUS = {
  reporting: { label: 'Reportando', tone: 'success' },
  silent: { label: 'Sin reportar', tone: 'danger' },
  waiting: { label: 'Esperando el primer reporte', tone: 'warning' },
  disabled: { label: 'Agente desactivado', tone: 'neutral' },
  none: { label: 'Sin agente', tone: 'neutral' },
};

export const SSL_STATUS = {
  ok: { label: 'Vigente', tone: 'success' },
  expiring: { label: 'Por vencer', tone: 'warning' },
  expired: { label: 'Vencido', tone: 'danger' },
  untrusted: { label: 'No confiable', tone: 'danger' },
  error: { label: 'Sin HTTPS', tone: 'neutral' },
  unchecked: { label: 'Sin revisar', tone: 'neutral' },
};

export const METRIC_LABELS = { cpu: 'CPU', memory: 'Memoria', disk: 'Disco' };

export const RANGE_OPTIONS = [
  { value: '24h', label: '24 h' },
  { value: '7d', label: '7 días' },
  { value: '30d', label: '30 días' },
  { value: '90d', label: '90 días' },
  { value: '1y', label: '1 año' },
];

export const INTERVAL_OPTIONS = [1, 5, 10, 15, 30, 60].map((m) => ({ value: String(m), label: m === 1 ? 'Cada minuto' : m === 60 ? 'Cada hora' : `Cada ${m} minutos` }));

const percentFormat = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** "93.89" → "93,89 %"; null → "—". */
export const pctText = (value) => (value === null || value === undefined ? '—' : `${percentFormat.format(Number(value))} %`);

/** 245 → "245 ms"; 1830 → "1,8 s". */
export function msText(ms) {
  if (ms === null || ms === undefined) return '—';
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toLocaleString('es-CO', { maximumFractionDigits: 1 })} s`;
}

/** 473261 → "5 d 11 h". */
export function uptimeText(seconds) {
  if (seconds === null || seconds === undefined) return '—';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days) return `${days} d ${hours} h`;
  if (hours) return `${hours} h ${minutes} min`;
  return `${minutes} min`;
}

/** Tono de una barra de uso según su umbral: rojo por encima, ámbar cerca (a 10 puntos). */
export function usageTone(value, threshold) {
  if (value === null || value === undefined) return 'neutral';
  const n = Number(value);
  if (threshold && n > threshold) return 'danger';
  if (threshold && n > threshold - 10) return 'warning';
  return 'ok';
}

/** Estado del agente de un servidor para mostrar. */
export const agentStatusOf = (monitor) => AGENT_STATUS[monitor ? monitor.status : 'none'];

/** Estado del certificado para mostrar. */
export const sslStatusOf = (ssl) => SSL_STATUS[ssl ? ssl.state : 'unchecked'];

/** "Vence en 12 días" / "Venció hace 2 días" / "Vence hoy". */
export function sslDaysText(ssl) {
  if (!ssl || ssl.daysLeft === null) return null;
  if (ssl.daysLeft < 0) return `Venció hace ${Math.abs(ssl.daysLeft)} ${Math.abs(ssl.daysLeft) === 1 ? 'día' : 'días'}`;
  if (ssl.daysLeft === 0) return 'Vence hoy';
  return `Vence en ${ssl.daysLeft} ${ssl.daysLeft === 1 ? 'día' : 'días'}`;
}
