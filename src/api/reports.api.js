import { http } from './http';

/**
 * Reportes (Fases 27 y 28). El catálogo dice qué reportes puede abrir el
 * usuario, con sus filtros, agrupaciones y columnas: el frontend no conoce
 * reportes concretos. Los importes llegan como texto decimal.
 */

/** Catálogo: [{ key, title, description, category, filters, groupBy }]. */
export async function listReports() {
  const response = await http.get('/reports');
  return response.data.data;
}

/** Un reporte con sus filtros: { columns, rows, totals, notes, appliedFilters, … }. */
export async function getReport(key, params) {
  const response = await http.get(`/reports/${key}`, { params });
  return response.data.data;
}

/** Listas para los filtros, según lo que el usuario puede ver: { projects, clients?, vendors?, incomeCategories?, expenseCategories?, employees? }. */
export async function getReportLookups() {
  const response = await http.get('/lookups/reports');
  return response.data.data;
}

/** Un archivo grande puede tardar más que una consulta normal (el servidor lo arma completo). */
const EXPORT_TIMEOUT = 120_000;

/** Nombre del archivo que envía el servidor (Content-Disposition), o uno por defecto. */
function fileNameFrom(headers, fallback) {
  const match = /filename="?([^";]+)"?/i.exec(headers?.['content-disposition'] ?? '');
  return match ? match[1] : fallback;
}

/**
 * Descarga el reporte en Excel o PDF con los mismos filtros (reports.export).
 * Un error (p. ej. 422 por pasar el límite de filas) llega como ApiError con su mensaje.
 */
export async function downloadReport(key, format, params) {
  const response = await http.get(`/reports/${key}/export`, { params: { ...params, format }, responseType: 'blob', timeout: EXPORT_TIMEOUT });
  const fileName = fileNameFrom(response.headers, `nexcore-${key}.${format}`);
  const url = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return fileName;
}
