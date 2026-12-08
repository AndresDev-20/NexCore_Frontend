import { http } from './http';

/**
 * Proyectos (Fase 11). `developmentPrice` y `currencyCode` solo llegan con
 * `projects.financial`. Sin `projects.read_all` solo llegan los proyectos donde
 * el usuario participa.
 */

export async function listProjects(params) {
  const response = await http.get('/projects', { params });
  return { rows: response.data.data, meta: response.data.meta };
}

/** { byStatus: { idea: n, … }, total, active } */
export async function getProjectsSummary() {
  const response = await http.get('/projects/summary');
  return response.data.data;
}

/** Detalle con nextMilestone y currentVersion. */
export async function getProject(id) {
  const response = await http.get(`/projects/${id}`);
  return response.data.data;
}

export async function createProject(data) {
  const response = await http.post('/projects', data);
  return response.data.data;
}

export async function updateProject(id, data) {
  const response = await http.patch(`/projects/${id}`, data);
  return response.data.data;
}

/** data: { status, note? } */
export async function changeProjectStatus(id, data) {
  const response = await http.post(`/projects/${id}/status`, data);
  return response.data.data;
}

export async function getProjectStatusHistory(id) {
  const response = await http.get(`/projects/${id}/status-history`);
  return response.data.data;
}

export async function archiveProject(id) {
  const response = await http.post(`/projects/${id}/archive`);
  return response.data.data;
}

export async function unarchiveProject(id) {
  const response = await http.post(`/projects/${id}/unarchive`);
  return response.data.data;
}

/* Equipo del proyecto */

export async function listProjectMembers(projectId, { includeFormer = false } = {}) {
  const response = await http.get(`/projects/${projectId}/members`, { params: includeFormer ? { includeFormer: true } : {} });
  return response.data.data;
}

export async function addProjectMember(projectId, data) {
  const response = await http.post(`/projects/${projectId}/members`, data);
  return response.data.data;
}

export async function updateProjectMember(id, data) {
  const response = await http.patch(`/project-members/${id}`, data);
  return response.data.data;
}

/** Retira (no borra): guarda la fecha de salida. */
export async function removeProjectMember(id, leftAt) {
  const response = await http.delete(`/project-members/${id}`, { params: leftAt ? { leftAt } : {} });
  return response.data.data;
}

/* Entregas (hitos) */

export async function listProjectMilestones(projectId) {
  const response = await http.get(`/projects/${projectId}/milestones`);
  return response.data.data;
}

export async function createProjectMilestone(projectId, data) {
  const response = await http.post(`/projects/${projectId}/milestones`, data);
  return response.data.data;
}

export async function updateProjectMilestone(id, data) {
  const response = await http.patch(`/project-milestones/${id}`, data);
  return response.data.data;
}

/** data: { status: pending | delivered | cancelled, deliveredAt? } */
export async function changeMilestoneStatus(id, data) {
  const response = await http.post(`/project-milestones/${id}/status`, data);
  return response.data.data;
}

/* Versiones */

export async function listProjectVersions(projectId) {
  const response = await http.get(`/projects/${projectId}/versions`);
  return response.data.data;
}

export async function createProjectVersion(projectId, data) {
  const response = await http.post(`/projects/${projectId}/versions`, data);
  return response.data.data;
}

export async function updateProjectVersion(id, data) {
  const response = await http.patch(`/project-versions/${id}`, data);
  return response.data.data;
}

/** { baseCurrency, currencies, employees, clients, wonOpportunities } (projects.create o projects.update) */
export async function getProjectLookups() {
  const response = await http.get('/lookups/projects');
  return response.data.data;
}
