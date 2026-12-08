import { http } from './http';

/**
 * Colaboradores del equipo (Fase 7).
 * `hourlyCost` y `costCurrency` solo llegan si el usuario tiene `team.costs`.
 */

export async function listEmployees(params) {
  const response = await http.get('/employees', { params });
  return { rows: response.data.data, meta: response.data.meta };
}

export async function getEmployee(id) {
  const response = await http.get(`/employees/${id}`);
  return response.data.data;
}

export async function createEmployee(data) {
  const response = await http.post('/employees', data);
  return response.data.data;
}

export async function updateEmployee(id, data) {
  const response = await http.patch(`/employees/${id}`, data);
  return response.data.data;
}
