import { http } from './http';

/**
 * Monitoreo (Fase 29). Solo datos reales: sin revisiones o sin agente llegan
 * vacíos (lastCheck/latest null, points []). Porcentajes como texto ("93.89").
 * range: '24h' | '7d' (detalle) | '30d' | '90d' | '1y' (resumen por hora).
 */
const data = (response) => response.data.data;

export const getMonitoringOverview = async () => data(await http.get('/monitoring/overview'));

export const listSiteCandidates = async () => data(await http.get('/monitoring/sites/candidates'));
export const getSite = async (id, range) => data(await http.get(`/monitoring/sites/${id}`, { params: { range } }));
export const createSite = async (body) => data(await http.post('/monitoring/sites', body));
export const updateSite = async (id, body) => data(await http.patch(`/monitoring/sites/${id}`, body));
export const checkSiteNow = async (id) => data(await http.post(`/monitoring/sites/${id}/check`));

export const getServerMonitoring = async (serverId, range) => data(await http.get(`/monitoring/servers/${serverId}`, { params: { range } }));
/** Genera o rota la credencial: { monitor, install: { monitorId, secret, scriptUrl, env, commands } } (una sola vez). */
export const issueAgentCredentials = async (serverId) => data(await http.post(`/monitoring/servers/${serverId}/credentials`));
export const updateServerMonitoring = async (serverId, body) => data(await http.patch(`/monitoring/servers/${serverId}`, body));

export const checkDomainSsl = async (domainId) => data(await http.post(`/monitoring/domains/${domainId}/ssl-check`));
