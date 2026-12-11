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

/* Fase 35: recolectores, precio del kilo y pesajes */

/** params: { includeInactive, search } → recolectores con { stats: { kilos, amount, unpaidKilos, unpaidAmount, lastWeighDate } } */
export async function listPickers(params) {
  const response = await http.get('/coffee/pickers', { params });
  return response.data.data;
}

export async function createPicker(data) {
  const response = await http.post('/coffee/pickers', data);
  return response.data.data;
}

export async function updatePicker(id, data) {
  const response = await http.patch(`/coffee/pickers/${id}`, data);
  return response.data.data;
}

export async function deletePicker(id) {
  const response = await http.delete(`/coffee/pickers/${id}`);
  return response.data.data;
}

/** → { rows, current, date } */
export async function listPickingPrices() {
  const response = await http.get('/coffee/picking-prices');
  return response.data.data;
}

export async function createPickingPrice(data) {
  const response = await http.post('/coffee/picking-prices', data);
  return response.data.data;
}

export async function deletePickingPrice(id) {
  const response = await http.delete(`/coffee/picking-prices/${id}`);
  return response.data.data;
}

/** params: { date, dateFrom, dateTo, pickerId, lotId, paid } → { rows, totals, truncated } */
export async function listWeighings(params) {
  const response = await http.get('/coffee/weighings', { params });
  return response.data.data;
}

export async function createWeighing(data) {
  const response = await http.post('/coffee/weighings', data);
  return response.data.data;
}

export async function updateWeighing(id, data) {
  const response = await http.patch(`/coffee/weighings/${id}`, data);
  return response.data.data;
}

export async function deleteWeighing(id) {
  const response = await http.delete(`/coffee/weighings/${id}`);
  return response.data.data;
}

/** La semana (lunes a domingo) que contiene `weekStart`. */
export async function getHarvestWeek(weekStart) {
  const response = await http.get('/coffee/harvest/week', { params: weekStart ? { weekStart } : {} });
  return response.data.data;
}

/* Fase 35: pago semanal a los recolectores */

export async function listPayrolls(params) {
  const response = await http.get('/coffee/payrolls', { params });
  return { rows: response.data.data, meta: response.data.meta };
}

/** data: { weekStart, pickerIds?, payDate?, fundingSource, financialAccountId?, fundingNote?, notes? } → con `warnings` */
export async function createPayroll(data) {
  const response = await http.post('/coffee/payrolls', data);
  return response.data.data;
}

export async function voidPayroll(id, reason) {
  const response = await http.post(`/coffee/payrolls/${id}/void`, { reason });
  return response.data.data;
}

/* Fase 35: bodega de café seco y ventas */

/** → { producedKilos, soldKilos, kilos, arrobas, cargas, cherryPerDryKilo } */
export async function getCoffeeStock() {
  const response = await http.get('/coffee/stock');
  return response.data.data;
}

export async function listDryBatches(params) {
  const response = await http.get('/coffee/dry-batches', { params });
  return response.data.data;
}

export async function createDryBatch(data) {
  const response = await http.post('/coffee/dry-batches', data);
  return response.data.data;
}

export async function deleteDryBatch(id) {
  const response = await http.delete(`/coffee/dry-batches/${id}`);
  return response.data.data;
}

export async function listCoffeeSales(params) {
  const response = await http.get('/coffee/sales', { params });
  return { rows: response.data.data, meta: response.data.meta };
}

export async function createCoffeeSale(data) {
  const response = await http.post('/coffee/sales', data);
  return response.data.data;
}

export async function voidCoffeeSale(id, reason) {
  const response = await http.post(`/coffee/sales/${id}/void`, { reason });
  return response.data.data;
}
