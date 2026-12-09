import { http } from './http';

/** Ventas de proyectos (Fase 32): /project-sales. */
export async function listProjectSales(params) {
  const response = await http.get('/project-sales', { params });
  return { rows: response.data.data, meta: response.data.meta };
}

export async function getProjectSale(id) {
  const response = await http.get(`/project-sales/${id}`);
  return response.data.data;
}

export async function createProjectSale(data) {
  const response = await http.post('/project-sales', data);
  return response.data.data;
}

export async function updateProjectSale(id, data) {
  const response = await http.patch(`/project-sales/${id}`, data);
  return response.data.data;
}

export async function deliverProjectSale(id, data = {}) {
  const response = await http.post(`/project-sales/${id}/deliver`, data);
  return response.data.data;
}

export async function addSaleInstallments(id, data) {
  const response = await http.post(`/project-sales/${id}/installments`, data);
  return response.data.data;
}

export async function cancelProjectSale(id, reason) {
  const response = await http.post(`/project-sales/${id}/cancel`, { reason });
  return response.data.data;
}
