/**
 * Convierte un importe escrito por la persona en el texto decimal que espera
 * la API ("50000.5"). Nunca usa Number/parseFloat: el valor sigue siendo texto.
 *
 * Sigue la convención colombiana (punto de miles, coma decimal) y tolera el
 * punto decimal cuando no puede ser separador de miles:
 *   "50.000"     → "50000"
 *   "50.000,50"  → "50000.50"
 *   "50000,5"    → "50000.5"
 *   "1.5"        → "1.5"
 * Devuelve null si el texto no es un importe válido y '' si está vacío.
 */
export function parseMoneyInput(value) {
  let text = String(value ?? '').replace(/[\s$]/g, '');
  if (text === '') return '';

  if (text.includes(',')) {
    // La coma es el decimal: los puntos solo pueden ser de miles.
    if (!/^\d{1,3}(\.\d{3})*(,\d+)?$|^\d+(,\d+)?$/.test(text)) return null;
    text = text.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
    text = text.replace(/\./g, '');
  }

  return /^\d+(\.\d+)?$/.test(text) ? text : null;
}
