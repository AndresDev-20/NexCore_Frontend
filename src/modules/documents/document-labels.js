import { File, FileImage, FileSpreadsheet, FileText, Presentation } from 'lucide-react';

/** Textos del módulo Documentos (mismos valores que el backend). */

export const DOCUMENT_CATEGORIES = {
  contract: 'Contrato',
  quote: 'Cotización',
  invoice: 'Factura',
  receipt: 'Comprobante',
  proposal: 'Propuesta',
  minutes: 'Acta',
  manual: 'Manual',
  technical: 'Documentación técnica',
  other: 'Otro',
};

export const categoryOptions = Object.entries(DOCUMENT_CATEGORIES).map(([value, label]) => ({ value, label }));
export const categoryLabel = (category) => DOCUMENT_CATEGORIES[category] ?? category;

/** Ícono según la extensión. */
export function fileIcon(extension) {
  if (['png', 'jpg', 'jpeg', 'webp'].includes(extension)) return FileImage;
  if (['xlsx', 'xls', 'csv'].includes(extension)) return FileSpreadsheet;
  if (['pptx', 'ppt'].includes(extension)) return Presentation;
  if (['pdf', 'docx', 'doc', 'txt'].includes(extension)) return FileText;
  return File;
}

/** Se pueden ver en NexCore (el resto se descarga). */
export const canPreview = (mimeType) => ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'].includes(mimeType);

/** 1536 → "1,5 KB" (solo para mostrar). */
export function fileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toLocaleString('es-CO', { maximumFractionDigits: value < 10 ? 1 : 0 })} ${units[unit]}`;
}

/** Revisión en el navegador antes de subir (el servidor vuelve a revisar el contenido). */
export function checkFile(file, lookups) {
  if (!file) return 'Elige un archivo';
  const extension = file.name.includes('.') ? file.name.split('.').pop().toLowerCase() : '';
  if (!lookups.allowedExtensions.includes(extension)) return `Tipo no permitido. Se aceptan: ${lookups.allowedExtensions.join(', ')}`;
  if (file.size === 0) return 'El archivo está vacío';
  if (file.size > lookups.maxUploadMb * 1024 * 1024) return `El archivo supera el máximo de ${lookups.maxUploadMb} MB`;
  return null;
}

/** Vínculos de un documento para mostrar: [{ key, label, text, to }]. */
export function documentLinks(doc) {
  const links = [];
  if (doc.client) links.push({ key: 'client', label: 'Cliente', text: doc.client.name, to: `/clients/${doc.client.id}` });
  if (doc.project) links.push({ key: 'project', label: 'Proyecto', text: `${doc.project.code} · ${doc.project.name}`, to: `/projects/${doc.project.id}` });
  if (doc.contract) links.push({ key: 'contract', label: 'Contrato', text: `${doc.contract.code} · ${doc.contract.title}`, to: `/contracts/${doc.contract.id}` });
  if (doc.receivable) links.push({ key: 'receivable', label: 'Cuenta por cobrar', text: doc.receivable.code ?? 'Borrador', to: `/finance/receivables/${doc.receivable.id}` });
  if (doc.payable) links.push({ key: 'payable', label: 'Cuenta por pagar', text: doc.payable.code ?? 'Borrador', to: `/finance/payables/${doc.payable.id}` });
  if (doc.payment) links.push({ key: 'payment', label: 'Pago', text: doc.payment.code ?? 'Borrador', to: `/finance/payments/${doc.payment.id}` });
  if (doc.task) links.push({ key: 'task', label: 'Tarea', text: doc.task.title, to: `/tasks/${doc.task.id}` });
  return links;
}

/** ¿Respalda un movimiento financiero confirmado? (no se desvincula ni se elimina) */
export const hasConfirmedFinancialLink = (doc) => [doc.receivable, doc.payable, doc.payment].some((l) => l && l.status !== 'draft');
