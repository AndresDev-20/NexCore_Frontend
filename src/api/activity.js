/**
 * Peticiones en curso (Fase 32, 32.4): alimenta la carga corta de andres.dev
 * (barra y mini terminal) sin acoplar los componentes a axios.
 */
let pending = 0;
const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener(pending));

export function startRequest(config) {
  if (config.__tracked || config.silentActivity) return;
  config.__tracked = true;
  pending += 1;
  emit();
}

export function endRequest(config) {
  if (!config?.__tracked) return;
  config.__tracked = false;
  pending = Math.max(0, pending - 1);
  emit();
}

/** listener(cantidad) en cada cambio; devuelve la función para dejar de escuchar. */
export function subscribeActivity(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
