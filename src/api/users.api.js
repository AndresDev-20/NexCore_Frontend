import { http } from './http';

/** Usuarios de la empresa (Fase 7). */

export async function listUsers(params) {
  const response = await http.get('/users', { params });
  return { rows: response.data.data, meta: response.data.meta };
}

/** Devuelve { user, temporaryPassword }. La contraseña llega UNA sola vez. */
export async function createUser(data) {
  const response = await http.post('/users', data);
  return response.data.data;
}

export async function updateUser(id, data) {
  const response = await http.patch(`/users/${id}`, data);
  return response.data.data;
}

/** Devuelve { user, temporaryPassword }. */
export async function resetUserPassword(id) {
  const response = await http.post(`/users/${id}/reset-password`);
  return response.data.data;
}
