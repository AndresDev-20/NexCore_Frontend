import { http } from './http';

/**
 * Productos, manifiestos y precios de sus planes (Fase 23; pantallas, Fase 24).
 * Los importes llegan como texto decimal ("150000.00"): se muestran con
 * formatMoney y nunca se suman en el navegador.
 */

const page = (response) => ({ rows: response.data.data, meta: response.data.meta });
const data = (response) => response.data.data;

/** params: { page, limit, search, status, includeRetired, projectId } */
export async function listProducts(params) {
  return page(await http.get('/products', { params }));
}

/** Ficha: datos, manifest (features, limits, usageMetrics), plans (con prices) y orphanPrices. */
export async function getProduct(id) {
  return data(await http.get(`/products/${id}`));
}

/** body: { code, name, description?, projectId? } */
export async function createProduct(body) {
  return data(await http.post('/products', body));
}

/** body: { code?, name?, description?, projectId?, status?: 'active' | 'retired' } */
export async function updateProduct(id, body) {
  return data(await http.patch(`/products/${id}`, body));
}

/* ------------------------------ manifiestos ------------------------------ */

export async function listProductManifests(productId, params) {
  return page(await http.get(`/products/${productId}/manifests`, { params }));
}

/** Manifiesto completo (content) y sus planes resueltos. */
export async function getProductManifest(productId, manifestId) {
  return data(await http.get(`/products/${productId}/manifests/${manifestId}`));
}

/**
 * Sube el contenido de nexcore.manifest.json.
 * → { accepted, manifestHash, manifestId, productVersion, isNew, isCurrent }
 */
export async function uploadProductManifest(productId, manifest) {
  return data(await http.post(`/products/${productId}/manifests`, { manifest }));
}

/* ------------------------------ precios ------------------------------ */

/** params: { includeInactive } */
export async function listProductPrices(productId, params) {
  return data(await http.get(`/products/${productId}/prices`, { params }));
}

/** body: { planCode, billingCycle, currencyCode, subtotal, taxAmount?, categoryId, notes? } */
export async function createProductPrice(productId, body) {
  return data(await http.post(`/products/${productId}/prices`, body));
}

/** body: { subtotal?, taxAmount?, categoryId?, isActive?, notes? } */
export async function updateProductPrice(productId, priceId, body) {
  return data(await http.patch(`/products/${productId}/prices/${priceId}`, body));
}
