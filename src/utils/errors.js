/**
 * Texto de un error para mostrar al usuario.
 * En desarrollo agrega el detalle técnico de los errores 500 (p. ej. una tabla
 * que no existe porque faltan migraciones); en producción nunca se muestra.
 */
export function errorMessage(error, fallback = 'Ocurrió un error inesperado') {
  const message = error?.message || fallback;
  if (import.meta.env.DEV && error?.debug) return `${message}. Detalle: ${error.debug}`;
  return message;
}
