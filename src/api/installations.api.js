import { http } from './http';

/**
 * Instalaciones de los productos (Fase 23; pantallas, Fase 24). Las
 * credenciales solo llegan al crear y al rotar el secreto: no se guardan en
 * ningún lado del navegador.
 */

const page = (response) => ({ rows: response.data.data, meta: response.data.meta });
const data = (response) => response.data.data;

/** params: { page, limit, search, productId, clientId, status: 'active' | 'revoked' | 'all', environment } */
export async function listInstallations(params) {
  return page(await http.get('/installations', { params }));
}

/** Ficha con tenants (cliente y último uso reportado). */
export async function getInstallation(id) {
  return data(await http.get(`/installations/${id}`));
}

/**
 * body: { productId, name, baseUrl, tenancy: 'single' | 'multi', environment, serverId?, clientId?, notes? }
 * → { installation, credentials: { installationId, installationSecret, env } }
 */
export async function createInstallation(body) {
  return data(await http.post('/installations', body));
}

/** body: { name?, baseUrl?, environment?, serverId?, clientId?, notes? } */
export async function updateInstallation(id, body) {
  return data(await http.patch(`/installations/${id}`, body));
}

/** → { installation, credentials } (el secreto anterior deja de servir de inmediato). */
export async function rotateInstallationSecret(id) {
  return data(await http.post(`/installations/${id}/rotate-secret`));
}

/** body: { reason } — final. */
export async function revokeInstallation(id, body) {
  return data(await http.post(`/installations/${id}/revoke`, body));
}

/** Avisos (webhooks) enviados. params: { page, limit, status } */
export async function listInstallationWebhooks(id, params) {
  return page(await http.get(`/installations/${id}/webhooks`, { params }));
}

export async function retryInstallationWebhook(id, deliveryId) {
  return data(await http.post(`/installations/${id}/webhooks/${deliveryId}/retry`));
}
