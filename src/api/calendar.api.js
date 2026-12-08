import { http } from './http';

/** Calendario (Fase 21): vista unificada y eventos propios. */

const data = (response) => response.data.data;

/**
 * Vista unificada. params: { from, to (AAAA-MM-DD, máx. 93 días), sources ('events,tasks'), mine }
 * → { from, to, today, timezone, sources, available, items }
 */
export async function getCalendar(params) {
  return data(await http.get('/calendar', { params }));
}

export async function getCalendarEvent(id) {
  return data(await http.get(`/calendar/events/${id}`));
}

/** body: { title, type, visibility, allDay, startDate?, endDate?, startsAt?, endsAt?, location?, description?, clientId?, projectId?, attendeeUserIds? } */
export async function createCalendarEvent(body) {
  return data(await http.post('/calendar/events', body));
}

export async function updateCalendarEvent(id, body) {
  return data(await http.patch(`/calendar/events/${id}`, body));
}

export async function cancelCalendarEvent(id) {
  return data(await http.post(`/calendar/events/${id}/cancel`));
}

/** Usuarios activos para invitar: { users: [{ id, fullName }] } */
export async function getCalendarLookups() {
  return data(await http.get('/lookups/calendar'));
}
