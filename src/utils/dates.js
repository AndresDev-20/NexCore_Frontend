/**
 * Fechas de calendario (AAAA-MM-DD) en la zona horaria de la empresa.
 * Mismo criterio que el backend (Backend/src/utils/dates.js).
 */

/** todayIn('America/Bogota') → '2026-11-19' */
export function todayIn(timeZone = 'America/Bogota') {
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());
}

/** addDays('2026-11-30', 1) → '2026-12-01' */
export function addDays(dateOnly, days) {
  const [year, month, day] = dateOnly.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

/**
 * Valor para un <input type="datetime-local"> (hora local del navegador):
 * toLocalInputValue(new Date()) → '2026-11-17T21:30'
 */
export function toLocalInputValue(date) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Lo escrito en un datetime-local (hora local) → ISO en UTC con zona ('…Z'),
 * que es lo que exige la API. '' → null.
 */
export function localInputToIso(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Días de calendario entre dos fechas AAAA-MM-DD (b − a): daysBetween('2026-11-18', '2026-11-30') → 12 */
export function daysBetween(a, b) {
  const toUtc = (value) => {
    const [year, month, day] = value.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((toUtc(b) - toUtc(a)) / 86_400_000);
}

/** Lunes de la semana de una fecha: mondayOf('2026-11-20') → '2026-11-16'. */
export function mondayOf(dateOnly) {
  const [year, month, day] = dateOnly.split('-').map(Number);
  const weekday = (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7; // 0 = lunes
  return addDays(dateOnly, -weekday);
}

/* ---------- Fechas y horas en la zona de la empresa (calendario, Fase 22) ---------- */

/** Partes de un instante en una zona: { year, month, day, hour, minute } (números). */
function partsIn(instant, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(instant));
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return { year: get('year'), month: get('month'), day: get('day'), hour: get('hour'), minute: get('minute') };
}

const pad = (n) => String(n).padStart(2, '0');

/** Fecha AAAA-MM-DD de un instante en la zona: dateInZone('2026-11-21T03:00:00Z', 'America/Bogota') → '2026-11-20' */
export function dateInZone(instant, timeZone) {
  const p = partsIn(instant, timeZone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Hora HH:mm de un instante en la zona. */
export function timeInZone(instant, timeZone) {
  const p = partsIn(instant, timeZone);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/** Valor de un <input type="datetime-local"> para un instante, en la zona de la empresa. */
export function isoToZonedInput(instant, timeZone) {
  if (!instant) return '';
  return `${dateInZone(instant, timeZone)}T${timeInZone(instant, timeZone)}`;
}

/**
 * Lo escrito en un datetime-local entendido en la zona de la empresa → ISO UTC.
 * zonedInputToIso('2026-11-20T15:00', 'America/Bogota') → '2026-11-20T20:00:00.000Z'
 */
export function zonedInputToIso(value, timeZone) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value ?? '');
  if (!match) return null;
  const [, y, mo, d, h, mi] = match.map(Number);
  const wanted = Date.UTC(y, mo - 1, d, h, mi);
  // Se corrige con la diferencia de la zona (dos pasos cubren cambios de horario).
  let guess = wanted;
  for (let i = 0; i < 2; i += 1) {
    const p = partsIn(guess, timeZone);
    guess += wanted - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  }
  return new Date(guess).toISOString();
}
