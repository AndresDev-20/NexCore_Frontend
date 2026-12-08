import { http } from './http';

/**
 * GET /health. El backend responde 503 (no 200) cuando MySQL está caído, pero
 * con el mismo cuerpo; se acepta para poder mostrar el estado "degradado".
 */
export async function getHealth() {
  const response = await http.get('/health', {
    validateStatus: (status) => status === 200 || status === 503,
  });
  return response.data.data;
}
