import './Badge.css';

/**
 * Etiqueta de estado.
 * @param {'neutral'|'primary'|'success'|'warning'|'danger'} tone
 * @param {boolean} dot  Punto de color a la izquierda.
 * @param {boolean} pulse Punto con latido (estados "en vivo").
 */
export function Badge({ tone = 'neutral', dot = false, pulse = false, children }) {
  return (
    <span className={`badge badge--${tone}`}>
      {dot && <span className={`badge__dot${pulse ? ' badge__dot--pulse' : ''}`} />}
      {children}
    </span>
  );
}
