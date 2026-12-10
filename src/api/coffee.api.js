import { http } from './http';

/* NexCoffe (Fase 34): el cultivo de café del dueño. */

export async function getCoffeePanel() {
  const response = await http.get('/coffee/panel');
  return response.data.data;
}

/** → { baseCurrency, currencies, lots, accounts? (con coffee.invest) } */
export async function getCoffeeLookups() {
  const response = await http.get('/coffee/lookups');
  return response.data.data;
}

/* lotes */

/** params: { status, includeRetired, search } */
export async function listLots(params) {
  const response = await http.get('/coffee/lots', { params });
  return response.data.data;
}

export async function getLot(id) {
  const response = await http.get(`/coffee/lots/${id}`);
  return response.data.data;
}

export async function createLot(data) {
  const response = await http.post('/coffee/lots', data);
  return response.data.data;
}

export async function updateLot(id, data) {
  const response = await http.patch(`/coffee/lots/${id}`, data);
  return response.data.data;
}

export async function deleteLot(id) {
  const response = await http.delete(`/coffee/lots/${id}`);
  return response.data.data;
}

/* inversiones */

/** params: { page, limit, lotId ('farm' = toda la finca), activityType, fundingSource, accountId, status, dateFrom, dateTo, search } → { rows, meta: { …, totals } } */
export async function listInvestments(params) {
  const response = await http.get('/coffee/investments', { params });
  return { rows: response.data.data, meta: response.data.meta };
}

export async function getInvestment(id) {
  const response = await http.get(`/coffee/investments/${id}`);
  return response.data.data;
}

/** → la inversión con `warnings` (p. ej. la cuenta quedó en negativo) */
export async function createInvestment(data) {
  const response = await http.post('/coffee/investments', data);
  return response.data.data;
}

/** Solo lo descriptivo: lotId, activityType, description, product, quantity, unit, fundingNote, notes. */
export async function updateInvestment(id, data) {
  const response = await http.patch(`/coffee/investments/${id}`, data);
  return response.data.data;
}

export async function voidInvestment(id, reason) {
  const response = await http.post(`/coffee/investments/${id}/void`, { reason });
  return response.data.data;
}

/* plan de labores */

/** params: { lotId, includeInactive } */
export async function listCarePlans(params) {
  const response = await http.get('/coffee/care-plans', { params });
  return response.data.data;
}

export async function createCarePlan(data) {
  const response = await http.post('/coffee/care-plans', data);
  return response.data.data;
}

export async function updateCarePlan(id, data) {
  const response = await http.patch(`/coffee/care-plans/${id}`, data);
  return response.data.data;
}

export async function deleteCarePlan(id) {
  const response = await http.delete(`/coffee/care-plans/${id}`);
  return response.data.data;
}
