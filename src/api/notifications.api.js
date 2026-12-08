import { http } from './http';

/**
 * Bandeja de avisos del usuario (Fase 21). Cada uno ve y marca solo los suyos.
 * Al marcar se emite el evento `nexcore:notifications-changed` para que la
 * campana y la página se mantengan al día entre sí.
 */

export const NOTIFICATIONS_CHANGED = 'nexcore:notifications-changed';
const changed = () => window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));

/** params: { page, limit, unread } → { rows, meta: { …paginación, unread } } */
export async function listNotifications(params) {
  const response = await http.get('/notifications', { params });
  return { rows: response.data.data, meta: response.data.meta };
}

export async function getUnreadCount() {
  const response = await http.get('/notifications/unread-count');
  return response.data.data.unread;
}

export async function markNotificationRead(id) {
  const response = await http.post(`/notifications/${id}/read`);
  changed();
  return response.data.data;
}

export async function markAllNotificationsRead() {
  const response = await http.post('/notifications/read-all');
  changed();
  return response.data.data.updated;
}

/* ------------------- preferencias (Fase 29) ------------------- */

/** → { emailAvailable, emailAddress, types: [{ type, group, groupLabel, label, description, inApp, email, defaults }] } */
export async function getNotificationPreferences() {
  const response = await http.get('/notifications/preferences');
  return response.data.data;
}

/** preferences: [{ type, inApp, email }] (solo las que cambian) → la misma forma del GET. */
export async function saveNotificationPreferences(preferences) {
  const response = await http.put('/notifications/preferences', { preferences });
  return response.data.data;
}

/** Correo de prueba a la propia dirección → { status: 'sent' | 'pending' | 'failed', error, to } */
export async function sendTestEmail() {
  const response = await http.post('/notifications/preferences/test-email');
  return response.data.data;
}
