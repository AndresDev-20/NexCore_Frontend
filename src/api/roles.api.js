import { http } from './http';

/** Roles y catálogo de permisos (Fases 3 y 7). */

export async function listRoles() {
  const response = await http.get('/roles');
  return response.data.data;
}

export async function listPermissionCatalog() {
  const response = await http.get('/permissions');
  return response.data.data;
}

export async function createRole(data) {
  const response = await http.post('/roles', data);
  return response.data.data;
}

export async function updateRole(id, data) {
  const response = await http.patch(`/roles/${id}`, data);
  return response.data.data;
}

export async function deleteRole(id) {
  await http.delete(`/roles/${id}`);
}
