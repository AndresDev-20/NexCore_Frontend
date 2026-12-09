import { useEffect } from 'react';

/**
 * Desvanecido en los bordes de una fila con desplazamiento horizontal (Fase 33):
 * marca el elemento con data-fade="start|end|both" cuando hay contenido
 * oculto a ese lado, para que el CSS muestre que hay más opciones.
 * deps: lo que puede cambiar el ancho del contenido.
 */
export function useScrollFade(ref, deps = []) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => {
      const start = el.scrollLeft > 2;
      const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
      el.dataset.fade = start && end ? 'both' : start ? 'start' : end ? 'end' : 'none';
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      observer?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/** Lleva `child` a la vista dentro de `container` sin mover la página. */
export function scrollChildIntoView(container, child) {
  if (!container || !child) return;
  const left = child.offsetLeft - container.offsetLeft;
  const right = left + child.offsetWidth;
  if (left < container.scrollLeft) container.scrollTo({ left: Math.max(0, left - 24), behavior: 'smooth' });
  else if (right > container.scrollLeft + container.clientWidth) container.scrollTo({ left: right - container.clientWidth + 24, behavior: 'smooth' });
}
