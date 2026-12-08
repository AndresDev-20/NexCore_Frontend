import { http } from './http';

/**
 * Endpoints de /auth. login y logout no disparan la renovación automática
 * (skipAuthRefresh); change-password y me sí, porque usan el access token.
 */
const options = { skipAuthRefresh: true };

export async function login(identifier, password) {
  const response = await http.post('/auth/login', { identifier, password }, options);
  return response.data.data;
}

export async function logout() {
  await http.post('/auth/logout', null, options);
}

export async function changePassword(currentPassword, newPassword) {
  const response = await http.post('/auth/change-password', { currentPassword, newPassword });
  return response.data.data;
}

export async function getMe() {
  const response = await http.get('/auth/me');
  return response.data.data;
}
