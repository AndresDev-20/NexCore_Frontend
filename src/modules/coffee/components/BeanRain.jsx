import { useEffect, useState } from 'react';
import './BeanRain.css';

const BEANS = 16;
const DURATION_MS = 2200;

/** Posiciones fijas (sin aleatorio en el render): repartidas a lo ancho con algo de variación. */
const SPOTS = Array.from({ length: BEANS }, (_, i) => ({
  left: ((i * 37) % 100) + (i % 3) * 1.5,
  delay: (i * 97) % 600,
  spin: (i % 2 ? 1 : -1) * (180 + ((i * 53) % 220)),
  size: 12 + ((i * 7) % 10),
  red: i % 4 === 0,
}));

/**
 * Lluvia de granos de café (Fase 34) al registrar una inversión o un lote.
 * `burst`: número que cambia en cada registro (0 = nada). Se quita sola; con
 * «reducir movimiento» no se muestra.
 */
export function BeanRain({ burst }) {
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (!burst) return undefined;
    const show = setTimeout(() => setShown(burst), 0);
    const hide = setTimeout(() => setShown(0), DURATION_MS);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [burst]);

  if (!shown) return null;
  return (
    <div className="bean-rain" aria-hidden="true" key={shown}>
      {SPOTS.map((s, i) => (
        <span
          key={i}
          className={`bean-rain__bean${s.red ? ' bean-rain__bean--cherry' : ''}`}
          style={{ left: `${s.left}%`, animationDelay: `${s.delay}ms`, '--spin': `${s.spin}deg`, '--size': `${s.size}px` }}
        />
      ))}
    </div>
  );
}
