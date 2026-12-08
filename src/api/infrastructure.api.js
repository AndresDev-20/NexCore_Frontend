import { http } from './http';

/**
 * Infraestructura (Fases 15 y 16): servidores y su prorrateo, dominios,
 * servicios, renovaciones próximas y costos. Los precios (contractPrice,
 * currencyCode, billingCycle) solo llegan con infrastructure.financial y los
 * importes son texto decimal ("120000.00").
 */

const page = (response) => ({ rows: response.data.data, meta: response.data.meta });

/* ------------------------------ Servidores ------------------------------ */

/** params: { page, limit, search, status, includeCancelled, kind, vendorId, projectId, renewsBefore, sort, order } */
export async function listServers(params) {
  return page(await http.get('/servers', { params }));
}

export async function getServer(id) {
  const response = await http.get(`/servers/${id}`);
  return response.data.data;
}

export async function createServer(data) {
  const response = await http.post('/servers', data);
  return response.data.data;
}

/** También cancela (`status: 'cancelled'`, `cancelledOn?`) o reactiva. */
export async function updateServer(id, data) {
  const response = await http.patch(`/servers/${id}`, data);
  return response.data.data;
}

/** Historia del prorrateo: [{ validFrom, validTo, projects, allocatedPct, unallocatedPct }], el más reciente primero. */
export async function getServerAllocations(id) {
  const response = await http.get(`/servers/${id}/allocations`);
  return response.data.data;
}

/** data: { effectiveFrom, allocations: [{ projectId, allocationPct }] } */
export async function setServerAllocations(id, data) {
  const response = await http.put(`/servers/${id}/allocations`, data);
  return response.data.data;
}

/* ------------------------------- Dominios ------------------------------- */

/** params: { page, limit, search, status, includeEnded, expired, projectId, clientId, serverId, registrarVendorId, expiresBefore, sort, order } */
export async function listDomains(params) {
  return page(await http.get('/domains', { params }));
}

export async function getDomain(id) {
  const response = await http.get(`/domains/${id}`);
  return response.data.data;
}

export async function createDomain(data) {
  const response = await http.post('/domains', data);
  return response.data.data;
}

/** También transfiere o cancela (`status`, `endedOn?`) o reactiva. */
export async function updateDomain(id, data) {
  const response = await http.patch(`/domains/${id}`, data);
  return response.data.data;
}

/* ------------------------------- Servicios ------------------------------- */

/** params: { page, limit, search, status, includeCancelled, type, vendorId, serverId, domainId, projectId, renewsBefore, sort, order } */
export async function listInfrastructureServices(params) {
  return page(await http.get('/infrastructure-services', { params }));
}

export async function getInfrastructureService(id) {
  const response = await http.get(`/infrastructure-services/${id}`);
  return response.data.data;
}

export async function createInfrastructureService(data) {
  const response = await http.post('/infrastructure-services', data);
  return response.data.data;
}

export async function updateInfrastructureService(id, data) {
  const response = await http.patch(`/infrastructure-services/${id}`, data);
  return response.data.data;
}

/* ------------------------- Renovaciones y costos ------------------------- */

/** { from, until, days, overdue, items: [{ kind, id, name, date, daysLeft, isOverdue, autoRenew, status, serviceType? }] } */
export async function getRenewals(params) {
  const response = await http.get('/infrastructure/renewals', { params });
  return response.data.data;
}

/** Costo real frente a contratado (infrastructure.financial). params: { dateFrom?, dateTo? } */
export async function getInfrastructureCosts(params) {
  const response = await http.get('/infrastructure/costs', { params });
  return response.data.data;
}
