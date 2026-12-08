import { http } from './http';

/** Categorías de ingresos/gastos y métodos de pago (Fase 5). */

/** Árbol: [{ ...categoria, children: [...] }] */
export async function listCategories({ type, includeInactive } = {}) {
  const response = await http.get('/categories', { params: { type, includeInactive } });
  return response.data.data;
}

export async function createCategory(data) {
  const response = await http.post('/categories', data);
  return response.data.data;
}

export async function updateCategory(id, data) {
  const response = await http.patch(`/categories/${id}`, data);
  return response.data.data;
}

export async function listPaymentMethods({ includeInactive } = {}) {
  const response = await http.get('/payment-methods', { params: { includeInactive } });
  return response.data.data;
}

export async function createPaymentMethod(data) {
  const response = await http.post('/payment-methods', data);
  return response.data.data;
}

export async function updatePaymentMethod(id, data) {
  const response = await http.patch(`/payment-methods/${id}`, data);
  return response.data.data;
}
