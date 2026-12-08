import { http } from './http';

/**
 * Documentos (Fase 21). Los archivos están en un almacenamiento privado: se
 * descargan con la sesión del usuario (nunca hay enlaces públicos).
 */

const page = (response) => ({ rows: response.data.data, meta: response.data.meta });
const data = (response) => response.data.data;
// Subidas y descargas pueden tardar más que el límite general de 15 s.
const FILE_TIMEOUT = 5 * 60 * 1000;

/**
 * params: { page, limit, search, category, status (active|archived|all),
 * clientId, projectId, contractId, receivableId, payableId, paymentId, taskId, unlinked }
 */
export async function listDocuments(params) {
  return page(await http.get('/documents', { params }));
}

/** { total, archived, byCategory } de los visibles, opcionalmente de un vínculo. */
export async function getDocumentCounts(params) {
  return data(await http.get('/documents/counts', { params }));
}

export async function getDocument(id) {
  return data(await http.get(`/documents/${id}`));
}

/** FormData con los campos (los vacíos no se envían) y el archivo al final. */
function formData(fields, file) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && value !== null && value !== '') form.append(key, value);
  }
  form.append('file', file);
  return form;
}

/**
 * Sube un documento. fields: { category, title?, description?, note?, clientId?, projectId?, contractId?,
 * receivableId?, payableId?, paymentId?, taskId? }. onProgress(0–100).
 */
export async function uploadDocument(fields, file, onProgress) {
  return data(
    await http.post('/documents', formData(fields, file), {
      timeout: FILE_TIMEOUT,
      onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
    })
  );
}

/** Nueva versión (la vigente pasa a ser esta). fields: { note? } */
export async function uploadDocumentVersion(id, fields, file, onProgress) {
  return data(
    await http.post(`/documents/${id}/versions`, formData(fields, file), {
      timeout: FILE_TIMEOUT,
      onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
    })
  );
}

/** body: { title?, category?, description?, <vínculo>? } (null quita un vínculo). */
export async function updateDocument(id, body) {
  return data(await http.patch(`/documents/${id}`, body));
}

export async function archiveDocument(id) {
  return data(await http.post(`/documents/${id}/archive`));
}

export async function restoreDocument(id) {
  return data(await http.post(`/documents/${id}/restore`));
}

/** Solo archivados; el que respalda un movimiento financiero confirmado no se elimina (409). */
export async function deleteDocument(id) {
  await http.delete(`/documents/${id}`);
}

/** El archivo como Blob (con la sesión). params: { version?, inline? } */
export async function fetchDocumentFile(id, params = {}) {
  const response = await http.get(`/documents/${id}/download`, { params, responseType: 'blob', timeout: FILE_TIMEOUT });
  return response.data;
}

/** Descarga al equipo con el nombre original. */
export async function downloadDocumentFile(id, fileName, version) {
  const blob = await fetchDocumentFile(id, version ? { version } : {});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
