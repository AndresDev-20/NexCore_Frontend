import { http } from './http';

/** Monedas y tasas de cambio (Fase 5). Las tasas viajan como texto ("4012.500000"). */

export async function listCurrencies() {
  const response = await http.get('/currencies');
  return response.data.data;
}

export async function getCurrencyCatalog() {
  const response = await http.get('/currencies/catalog');
  return response.data.data;
}

export async function setCurrencyActive(code, isActive) {
  const response = await http.patch(`/currencies/${code}`, { isActive });
  return response.data.data;
}

/** Devuelve { rows, meta } para la tabla paginada. */
export async function listExchangeRates(params) {
  const response = await http.get('/exchange-rates', { params });
  return { rows: response.data.data, meta: response.data.meta };
}

export async function getEffectiveRate(currency, date) {
  const response = await http.get('/exchange-rates/effective', { params: { currency, date } });
  return response.data.data;
}

export async function createExchangeRate(data) {
  const response = await http.post('/exchange-rates', data);
  return response.data.data;
}

export async function updateExchangeRate(id, data) {
  const response = await http.patch(`/exchange-rates/${id}`, data);
  return response.data.data;
}
