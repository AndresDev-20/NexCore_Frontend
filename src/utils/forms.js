/**
 * Utilidades para formularios con React Hook Form.
 */

/** Solo los campos que el usuario modificó (para enviar un PATCH mínimo). */
export function dirtyValues(dirtyFields, values) {
  return Object.fromEntries(
    Object.keys(dirtyFields)
      .filter((field) => dirtyFields[field])
      .map((field) => [field, values[field]])
  );
}

/**
 * Lleva los errores 422 del backend a cada campo del formulario.
 * Devuelve true si pudo asignar al menos uno (el resto se muestra como aviso).
 */
export function applyServerErrors(error, setError, knownFields) {
  if (error?.code !== 'VALIDATION_ERROR' || !error.details?.length) return false;
  let applied = false;
  error.details.forEach(({ field, message }, index) => {
    if (knownFields.includes(field)) {
      setError(field, { type: 'server', message }, { shouldFocus: index === 0 });
      applied = true;
    }
  });
  return applied;
}

/** null/undefined → '' para inputs controlados por el formulario. */
export function toFormValues(source, fields) {
  return Object.fromEntries(fields.map((field) => [field, source?.[field] ?? '']));
}
