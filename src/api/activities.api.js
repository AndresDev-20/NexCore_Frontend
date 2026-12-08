import { http } from './http';

/** Actividades comerciales y seguimientos (Fase 9). Fechas en ISO con zona horaria. */

export async function listActivities(params) {
  const response = await http.get('/activities', { params });
  return { rows: response.data.data, meta: response.data.meta };
}

export async function createActivity(data) {
  const response = await http.post('/activities', data);
  return response.data.data;
}

export async function updateActivity(id, data) {
  const response = await http.patch(`/activities/${id}`, data);
  return response.data.data;
}

/** data: { outcome?, completedAt? } */
export async function completeActivity(id, data = {}) {
  const response = await http.post(`/activities/${id}/complete`, data);
  return response.data.data;
}

export async function deleteActivity(id) {
  await http.delete(`/activities/${id}`);
}
