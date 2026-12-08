import { http } from './http';

/**
 * Dashboard (Fases 25 y 26). El servidor solo envía las secciones que el
 * usuario puede ver: una sección ausente no se dibuja. Los importes llegan como
 * texto decimal y se muestran con formatMoney, sin sumarlos en el navegador.
 */

/** Indicadores, paneles y alertas: { today, operations, finance?, recurring?, panels, alerts }. */
export async function getDashboard() {
  const response = await http.get('/dashboard');
  return response.data.data;
}

/** Series para las gráficas. months: 3 a 24 (12 por defecto). */
export async function getDashboardTrends({ months } = {}) {
  const response = await http.get('/dashboard/trends', { params: { months } });
  return response.data.data;
}
