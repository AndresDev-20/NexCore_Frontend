import { http } from './http';

/**
 * Licencias: el plan de cada cliente en cada producto (Fase 23; pantallas,
 * Fase 24). Cada licencia trae `status` (guardado) y `effectiveStatus` (el que
 * ve el producto hoy: una prueba o una gracia vencidas son `suspended`).
 */

const page = (response) => ({ rows: response.data.data, meta: response.data.meta });
const data = (response) => response.data.data;

/** params: { page, limit, search, status (uno o 'all'), productId, installationId, clientId } */
export async function listLicenses(params) {
  return page(await http.get('/licenses', { params }));
}

/** Llave pública (PEM) para NEXCORE_LICENSE_PUBLIC_KEY: { algorithm, curve, keyId, publicKeyPem, derivedForDevelopment } (products.read). */
export async function getLicensePublicKey() {
  return data(await http.get('/licenses/public-key'));
}

/** Ficha con plan (features, limits), uso reportado e historial (events). */
export async function getLicense(id) {
  return data(await http.get(`/licenses/${id}`));
}

/**
 * Prueba: { tenantId, clientId?, mode: 'trial', planCode, trialEndsOn? }
 * Paga: { tenantId, clientId?, mode: 'paid', priceId, startDate?, contractId? }
 */
export async function activateLicense(body) {
  return data(await http.post('/licenses', body));
}

/** De prueba a paga: { priceId, startDate?, contractId? } */
export async function subscribeLicense(id, body) {
  return data(await http.post(`/licenses/${id}/subscribe`, body));
}

/** Paga: { priceId } · De prueba: { planCode } */
export async function changeLicensePlan(id, body) {
  return data(await http.post(`/licenses/${id}/change-plan`, body));
}

/** { reason } */
export async function suspendLicense(id, body) {
  return data(await http.post(`/licenses/${id}/suspend`, body));
}

/** { reason? } */
export async function reactivateLicense(id, body) {
  return data(await http.post(`/licenses/${id}/reactivate`, body));
}

/** { reason, date? } — final; termina su servicio recurrente. */
export async function cancelLicense(id, body) {
  return data(await http.post(`/licenses/${id}/cancel`, body));
}

/** Revisa ya los estados por pagos → { checked, pastDue, suspended, recovered } */
export async function evaluateLicenses() {
  return data(await http.post('/licenses/evaluate'));
}

/**
 * Listas para activar (licenses.manage): { products (plans, prices, trialDays),
 * installations (tenants con clientId, clientName, hasOpenLicense), clients, contracts }
 */
export async function getLicenseLookups() {
  return data(await http.get('/lookups/licenses'));
}
