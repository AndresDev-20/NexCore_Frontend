import { http } from './http';

/** Oportunidades y embudo comercial (Fase 9). Los importes viajan como texto. */

export async function listOpportunities(params) {
  const response = await http.get('/opportunities', { params });
  return { rows: response.data.data, meta: response.data.meta };
}

export async function getPipeline(params) {
  const response = await http.get('/opportunities/pipeline', { params });
  return response.data.data;
}

export async function createOpportunity(data) {
  const response = await http.post('/opportunities', data);
  return response.data.data;
}

export async function updateOpportunity(id, data) {
  const response = await http.patch(`/opportunities/${id}`, data);
  return response.data.data;
}

/** data: { stage, probability?, lostReason?, estimatedAmount?, closedAt? } */
export async function changeOpportunityStage(id, data) {
  const response = await http.post(`/opportunities/${id}/stage`, data);
  return response.data.data;
}

export async function deleteOpportunity(id) {
  await http.delete(`/opportunities/${id}`);
}
