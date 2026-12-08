/**
 * Copia texto al portapapeles.
 * 1. API moderna (navigator.clipboard), si el navegador la permite.
 * 2. Método clásico con un textarea temporal (execCommand), para navegadores
 *    o vistas incrustadas que bloquean la API moderna.
 * Devuelve true si se copió.
 */
export async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Continúa con el método clásico.
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    textarea.remove();
  }
}

/** Selecciona el contenido de un elemento (para que la persona copie con Ctrl+C). */
export function selectContents(element) {
  if (!element) return;
  const range = document.createRange();
  range.selectNodeContents(element);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}
