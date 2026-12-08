import { http } from './http';

/** Contactos de los clientes (Fase 9). */

export async function listClientContacts(clientId) {
  const response = await http.get(`/clients/${clientId}/contacts`);
  return response.data.data;
}

export async function createClientContact(clientId, data) {
  const response = await http.post(`/clients/${clientId}/contacts`, data);
  return response.data.data;
}

export async function updateClientContact(id, data) {
  const response = await http.patch(`/contacts/${id}`, data);
  return response.data.data;
}

/** Devuelve { deleted, newPrimaryContactId }. */
export async function deleteClientContact(id) {
  const response = await http.delete(`/contacts/${id}`);
  return response.data.data;
}
