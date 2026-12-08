import { http } from './http';

/** Clientes y prospectos (Fase 9). */

export async function listClients(params) {
  const response = await http.get('/clients', { params });
  return { rows: response.data.data, meta: response.data.meta };
}

/** Detalle con contactos y cantidad de oportunidades abiertas. */
export async function getClient(id) {
  const response = await http.get(`/clients/${id}`);
  return response.data.data;
}

export async function createClient(data) {
  const response = await http.post('/clients', data);
  return response.data.data;
}

export async function updateClient(id, data) {
  const response = await http.patch(`/clients/${id}`, data);
  return response.data.data;
}

export async function archiveClient(id) {
  const response = await http.post(`/clients/${id}/archive`);
  return response.data.data;
}

export async function unarchiveClient(id) {
  const response = await http.post(`/clients/${id}/unarchive`);
  return response.data.data;
}
