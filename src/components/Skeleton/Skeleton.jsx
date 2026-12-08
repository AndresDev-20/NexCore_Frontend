import './Skeleton.css';

/** Bloque de carga con brillo animado. Ocupa el lugar del contenido que llegará. */
export function Skeleton({ width = '100%', height = '1em', radius, className = '' }) {
  return (
    <span
      className={`skeleton ${className}`.trim()}
      style={{ width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}
