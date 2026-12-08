/** Textos del Dashboard. */

/** «1 prospecto» / «3 prospectos». */
export function plural(count, singular, pluralForm = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/** Une las partes con « · » omitiendo las vacías. */
export function joinParts(parts) {
  return parts.filter(Boolean).join(' · ');
}

/** «sábado, 29 de noviembre de 2026» a partir de 'YYYY-MM-DD' (sin corrimiento de zona). */
export function longDate(value) {
  if (!value) return '';
  const [year, month, day] = value.split('-').map(Number);
  const text = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, day))
  );
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Saludo según la hora local. */
export function greeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Buenos días';
  if (hour < 19) return 'Buenas tardes';
  return 'Buenas noches';
}
