import { http } from './http';

/** Registro de auditoría (solo lectura). Devuelve { rows, meta }. */
export async function listAuditLogs(params) {
  const response = await http.get('/audit-logs', { params });
  return { rows: response.data.data, meta: response.data.meta };
}

/** Historial de un registro (Fase 29): { entityType, entityId, truncated, rows }. */
export async function getAuditHistory(entityType, entityId) {
  const response = await http.get(`/audit-logs/history/${entityType}/${entityId}`);
  return response.data.data;
}
