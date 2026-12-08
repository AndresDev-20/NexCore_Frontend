import { http } from './http';

/** Datos y preferencias de la empresa del usuario (Fase 5). */

export async function getCompany() {
  const response = await http.get('/company');
  return response.data.data;
}

export async function updateCompany(changes) {
  const response = await http.patch('/company', changes);
  return response.data.data;
}

export async function getCompanySettings() {
  const response = await http.get('/company/settings');
  return response.data.data;
}

export async function updateCompanySettings(changes) {
  const response = await http.patch('/company/settings', changes);
  return response.data.data;
}
