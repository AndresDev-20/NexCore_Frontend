import { formatNumber } from '../../utils/format';

/** Textos del módulo Tareas (mismos valores que el backend). */

export const TASK_STATUSES = {
  pending: { label: 'Pendiente', tone: 'neutral' },
  in_progress: { label: 'En progreso', tone: 'primary' },
  in_review: { label: 'En revisión', tone: 'warning' },
  done: { label: 'Completada', tone: 'success' },
  cancelled: { label: 'Cancelada', tone: 'danger' },
};

export const OPEN_STATUSES = ['pending', 'in_progress', 'in_review'];

export const TASK_PRIORITIES = {
  low: { label: 'Baja', tone: 'neutral' },
  medium: { label: 'Media', tone: 'primary' },
  high: { label: 'Alta', tone: 'warning' },
  urgent: { label: 'Urgente', tone: 'danger' },
};

export const statusOptions = Object.entries(TASK_STATUSES).map(([value, { label }]) => ({ value, label }));
export const priorityOptions = Object.entries(TASK_PRIORITIES).map(([value, { label }]) => ({ value, label }));

/** "1.50" → "1,5 h" (solo para mostrar). */
export function hoursText(hours) {
  if (hours === null || hours === undefined) return '—';
  return `${formatNumber(hours, { maximumFractionDigits: 2 })} h`;
}

/**
 * Lo escrito como horas → texto decimal con 2 decimales, o null si no es válido.
 * Acepta "1,5", "1.5", "2" y "1:30" (horas:minutos). Sin Number en decimales:
 * todo se lleva a centésimas enteras.
 *   parseHoursInput('1:30') → '1.50' · parseHoursInput('0,25') → '0.25'
 */
export function parseHoursInput(text) {
  const value = String(text ?? '').trim();
  if (!value) return '';
  const clock = value.match(/^(\d{1,4}):([0-5]\d)$/);
  if (clock) {
    const minutes = Number(clock[1]) * 60 + Number(clock[2]);
    const hundredths = Math.round((minutes * 100) / 60); // entero: minutos → centésimas de hora
    return `${Math.floor(hundredths / 100)}.${String(hundredths % 100).padStart(2, '0')}`;
  }
  const decimal = value.match(/^(\d{1,4})(?:[.,](\d{1,2}))?$/);
  if (!decimal) return null;
  return `${Number(decimal[1])}.${(decimal[2] ?? '').padEnd(2, '0')}`;
}

/** "1.50" → "1,5" para precargar un campo de horas. */
export const hoursInputText = (hours) => (hours ? formatNumber(hours, { maximumFractionDigits: 2, useGrouping: false }) : '');

/** Equipo del proyecto en las listas (responsable y miembros activos). */
export const teamOf = (lookups, projectId) => lookups?.projects.find((p) => p.id === projectId)?.team ?? [];

/**
 * Duración escrita → minutos enteros, o null si no es válida ('' si está vacía).
 * Acepta "1:30", "1,5", "1.25" y "2". Con decimales se redondea al minuto.
 *   parseDurationMinutes('1:30') → 90 · parseDurationMinutes('0,25') → 15
 */
export function parseDurationMinutes(text) {
  const clock = String(text ?? '').trim().match(/^(\d{1,4}):([0-5]\d)$/);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]); // exacto, sin pasar por centésimas
  const hours = parseHoursInput(text);
  if (hours === '' || hours === null) return hours;
  const [whole, cents] = hours.split('.');
  return Math.round((Number(whole) * 100 + Number(cents)) * 60 / 100);
}

/** 90 → "1:30" para precargar un campo de duración. */
export const durationInputText = (minutes) => (minutes ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}` : '');

/** 90 → "1 h 30 min" (solo para mostrar). */
export function durationText(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** 90 → "1,5 h" (minutos a horas con 2 decimales, solo para mostrar). */
export function minutesHoursText(minutes) {
  const hundredths = Math.round((minutes * 100) / 60);
  return hoursText(`${Math.floor(hundredths / 100)}.${String(hundredths % 100).padStart(2, '0')}`);
}
