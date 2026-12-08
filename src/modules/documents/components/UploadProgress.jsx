/** Barra de progreso de una subida (0–100). */
export function UploadProgress({ value }) {
  if (value === null || value === undefined) return null;
  return (
    <div className="dcm-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-label="Progreso de la subida">
      <span className="dcm-progress__bar" style={{ width: `${value}%` }} />
      <span className="dcm-progress__text tabular-nums">{value < 100 ? `Subiendo… ${value} %` : 'Revisando el archivo…'}</span>
    </div>
  );
}
