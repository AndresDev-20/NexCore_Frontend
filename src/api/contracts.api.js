import { http } from './http';

/**
 * Contratos, servicios recurrentes y sus cobros (Fases 17 y 18). Los importes
 * llegan como texto decimal ("1500000.00"): se muestran con formatMoney y
 * nunca se suman en el navegador.
 */

const page = (response) => ({ rows: response.data.data, meta: response.data.meta });
const data = (response) => response.data.data;

/* ------------------------------- Contratos ------------------------------- */

/** params: { page, limit, search, status, includeClosed, clientId, projectId, type, ownerUserId, endsBefore, sort, order } */
export async function listContracts(params) {
  return page(await http.get('/contracts', { params }));
}

export async function getContract(id) {
  return data(await http.get(`/contracts/${id}`));
}

/** Se crea como borrador con su código (CTR-0001). */
export async function createContract(body) {
  return data(await http.post('/contracts', body));
}

export async function updateContract(id, body) {
  return data(await http.patch(`/contracts/${id}`, body));
}

/** body: { status: 'active' | 'suspended' | 'ended' | 'cancelled', date?, reason? } */
export async function changeContractStatus(id, body) {
  return data(await http.post(`/contracts/${id}/status`, body));
}

/** Cobros del contrato (exige finance.read): invoiced, drafts, services, mrr. */
export async function getContractSummary(id) {
  return data(await http.get(`/contracts/${id}/summary`));
}

/** { from, until, days, items: [{ …, nextDate, nextEvent: 'notice' | 'end', isOverdue }] } */
export async function getContractRenewals(params) {
  return data(await http.get('/contracts/renewals', { params }));
}

/** MRR y ARR de hoy: { date, baseCurrency, byCurrency, total: { mrr, arr }, missingRates } */
export async function getRecurringRevenue() {
  return data(await http.get('/contracts/mrr'));
}

/* -------------------------- Servicios recurrentes -------------------------- */

/** params: { status, includeEnded } */
export async function listContractServices(contractId, params) {
  return page(await http.get(`/contracts/${contractId}/services`, { params }));
}

export async function createContractService(contractId, body) {
  return data(await http.post(`/contracts/${contractId}/services`, body));
}

/** params: { page, limit, status, includeEnded, contractId, clientId, currencyCode } */
export async function listRecurringServices(params) {
  return page(await http.get('/recurring-services', { params }));
}

export async function getRecurringService(id) {
  return data(await http.get(`/recurring-services/${id}`));
}

export async function updateRecurringService(id, body) {
  return data(await http.patch(`/recurring-services/${id}`, body));
}

/** body: { status: 'paused' | 'active' | 'ended', date? } */
export async function changeRecurringServiceStatus(id, body) {
  return data(await http.post(`/recurring-services/${id}/status`, body));
}

/* ---------------------------- Cobros recurrentes ---------------------------- */

/** Qué se generaría hasta `until` (no escribe nada): { until, charges, totalsByCurrency, skipped } */
export async function previewRecurringCharges(params) {
  return data(await http.get('/recurring-charges/preview', { params }));
}

/** Crea los cobros en borrador (exige finance.create): { until, generated, receivables, skipped } */
export async function generateRecurringCharges(body = {}) {
  return data(await http.post('/recurring-charges/generate', body));
}
