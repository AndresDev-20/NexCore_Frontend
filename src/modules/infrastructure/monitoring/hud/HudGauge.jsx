import { useId } from 'react';
import { pctText, usageTone } from '../monitoring-labels';
import { useAnimatedNumber } from './hud-hooks';

/**
 * Medidor circular estilo HUD (CPU, memoria o disco): anillo de segmentos que
 * se encienden hasta el valor, arco interior con brillo, marca del umbral y el
 * porcentaje en dígitos. El color acompaña al estado, que también va en texto.
 * Sin dato: anillo apagado y «—».
 */
const SEGMENTS = 40;
const START = 135; // grados (0 = derecha, sentido horario): abajo a la izquierda
const SWEEP = 270;
const C = 100;

const STATE_TEXT = { ok: 'Holgado', warning: 'Alto', danger: 'Crítico', neutral: 'Sin datos' };

const digits = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function point(r, deg) {
  const rad = (deg * Math.PI) / 180;
  return [C + r * Math.cos(rad), C + r * Math.sin(rad)];
}

function arc(r, from, to) {
  const [x0, y0] = point(r, from);
  const [x1, y1] = point(r, to);
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

const STEP = SWEEP / SEGMENTS;
const SEGMENT_PATHS = Array.from({ length: SEGMENTS }, (_, i) => arc(84, START + i * STEP + 0.6, START + (i + 1) * STEP - 0.6));
const TICKS = Array.from({ length: 11 }, (_, i) => {
  const deg = START + (SWEEP * i) / 10;
  return { i, from: point(95, deg), to: point(i % 5 === 0 ? 101 : 98.5, deg) };
});
const FULL_ARC = arc(68, START, START + SWEEP);

export function HudGauge({ label, icon: Icon, value, threshold, primary, secondary, size = 'lg', delay = 0 }) {
  const id = useId().replace(/:/g, '');
  const tone = usageTone(value, threshold);
  const animated = useAnimatedNumber(value);
  const v = animated === null ? 0 : Math.min(100, Math.max(0, animated));
  const lit = Math.round((v / 100) * SEGMENTS);
  const shown = animated === null ? null : digits.format(Math.min(100, Math.max(0, animated))).split(',');
  const markerDeg = threshold ? START + (SWEEP * Number(threshold)) / 100 : null;

  return (
    <div className={`hud-gauge hud-gauge--${size} hud-gauge--${tone}`} style={{ '--i': delay }}>
      <div className="hud-gauge__dial" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value === null || value === undefined ? undefined : Number(value)} aria-valuetext={pctText(value)}>
        <svg viewBox="0 0 200 200" className="hud-gauge__svg" aria-hidden="true">
          <defs>
            <linearGradient id={`g-${id}`} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" className="hud-gauge__stop-a" />
              <stop offset="100%" className="hud-gauge__stop-b" />
            </linearGradient>
          </defs>
          <circle className="hud-gauge__spin" cx={C} cy={C} r="56" />
          {TICKS.map((t) => (
            <line key={t.i} className={`hud-gauge__tick${t.i % 5 === 0 ? ' hud-gauge__tick--major' : ''}`} x1={t.from[0]} y1={t.from[1]} x2={t.to[0]} y2={t.to[1]} />
          ))}
          {SEGMENT_PATHS.map((d, i) => (
            <path key={d} d={d} className={`hud-gauge__seg${i < lit ? ' hud-gauge__seg--on' : ''}${i === lit - 1 ? ' hud-gauge__seg--head' : ''}`} />
          ))}
          <path d={FULL_ARC} className="hud-gauge__track" pathLength="100" />
          {animated !== null && v > 0 && <path d={FULL_ARC} className="hud-gauge__bar" pathLength="100" strokeDasharray={`${v} 100`} stroke={`url(#g-${id})`} />}
          {markerDeg !== null && (
            <line
              className="hud-gauge__marker"
              x1={point(74, markerDeg)[0]}
              y1={point(74, markerDeg)[1]}
              x2={point(93, markerDeg)[0]}
              y2={point(93, markerDeg)[1]}
            >
              <title>{`Umbral ${threshold} %`}</title>
            </line>
          )}
        </svg>
        <div className="hud-gauge__center">
          {Icon && <Icon className="hud-gauge__icon" aria-hidden="true" />}
          <span className="hud-gauge__value tabular-nums">
            {shown ? (
              <>
                {shown[0]}
                <small>{`,${shown[1]}`}</small>
                <em>%</em>
              </>
            ) : (
              '—'
            )}
          </span>
          <span className="hud-gauge__state">{STATE_TEXT[tone]}</span>
        </div>
      </div>
      <div className="hud-gauge__info">
        <span className="hud-gauge__label">{label}</span>
        {primary && <span className="hud-gauge__primary tabular-nums">{primary}</span>}
        {secondary && <span className="hud-gauge__secondary tabular-nums">{secondary}</span>}
      </div>
    </div>
  );
}
