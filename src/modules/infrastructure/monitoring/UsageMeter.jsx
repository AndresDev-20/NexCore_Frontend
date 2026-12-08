import { pctText, usageTone } from './monitoring-labels';

/**
 * Barra de uso (CPU, memoria o disco) con su valor en texto. El color indica
 * cercanía al umbral (y se acompaña del número); sin dato, «—».
 */
export function UsageMeter({ label, value, threshold, compact = false }) {
  const tone = usageTone(value, threshold);
  const width = value === null || value === undefined ? 0 : Math.min(100, Math.max(0, Number(value)));
  return (
    <div className={`mon-meter mon-meter--${tone}${compact ? ' mon-meter--compact' : ''}`}>
      <span className="mon-meter__label">{label}</span>
      <span className="mon-meter__track" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value === null || value === undefined ? undefined : Number(value)}>
        <span className="mon-meter__fill" style={{ width: `${width}%` }} />
      </span>
      <span className="mon-meter__value tabular-nums">{pctText(value)}</span>
    </div>
  );
}
