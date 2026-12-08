/** id del texto de ayuda o error que describe un control (aria-describedby). */
export function describedBy(id, { error, hint }) {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}
