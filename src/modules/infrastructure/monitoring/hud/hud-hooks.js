import { useEffect, useRef, useState } from 'react';

/** true si el sistema pide menos movimiento (accesibilidad). */
export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Número que sube (o baja) suavemente hasta `target` (solo para dibujar: el
 * valor exacto se muestra aparte). null → null. Sin animación si el sistema
 * pide menos movimiento.
 */
export function useAnimatedNumber(target, duration = 1100) {
  const goal = target === null || target === undefined ? null : Number(target);
  const reduced = prefersReducedMotion();
  const [value, setValue] = useState(0);
  const fromRef = useRef(0);

  useEffect(() => {
    if (goal === null || reduced) {
      fromRef.current = goal ?? 0;
      return undefined;
    }
    const from = fromRef.current;
    const start = performance.now();
    let frame;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const next = from + (goal - from) * (1 - (1 - t) ** 3);
      fromRef.current = next;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [goal, duration, reduced]);

  if (goal === null) return null;
  return reduced ? goal : value;
}

/** Hora actual que se actualiza cada `ms` (para relojes y cuentas regresivas). */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(timer);
  }, [ms]);
  return now;
}
