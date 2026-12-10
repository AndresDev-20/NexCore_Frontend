import './CoffeePlant.css';

const GROUND = 128;
const LEAF = 'M0 0 C 6 -7, 19 -7, 26 0 C 19 7, 6 7, 0 0 Z';

/**
 * Mata de café que crece con la edad del lote (Fase 34): el tallo y los pares
 * de hojas dependen del avance hacia la primera cosecha (0–100); en la
 * primera floración salen flores blancas y en producción, cerezas rojas.
 * Todo es SVG con animaciones CSS (crece al aparecer y se mece suave); con
 * «reducir movimiento» queda quieta.
 *
 * progress: 0–100 · stage: 'growing' | 'flowering' | 'producing' · size: px de alto.
 */
export function CoffeePlant({ progress = 0, stage = 'growing', size = 140, label }) {
  const p = Math.max(0, Math.min(100, Number(progress) || 0));
  const height = 18 + p * 0.92;
  const top = GROUND - height;
  const pairs = Math.max(1, Math.min(9, 1 + Math.floor(p / 11)));
  const joints = Array.from({ length: pairs }, (_, i) => {
    const t = (i + 1) / (pairs + 0.6);
    const y = GROUND - height * t;
    // Hojas grandes abajo, pequeñas arriba; la mata se abre con la edad.
    const scale = (0.55 + 0.6 * (1 - t)) * (0.7 + p / 330);
    return { y, scale, i };
  });
  const flowering = stage === 'flowering' || stage === 'producing';
  const producing = stage === 'producing';

  return (
    <svg
      className={`coffee-plant coffee-plant--${stage}`}
      viewBox="0 0 120 140"
      width={(size * 120) / 140}
      height={size}
      role="img"
      aria-label={label ?? `Mata de café al ${p} % del camino a la primera cosecha`}
    >
      <ellipse className="coffee-plant__soil" cx="60" cy={GROUND + 4} rx="34" ry="5" />
      <g className="coffee-plant__body">
        <path className="coffee-plant__stem" d={`M60 ${GROUND} C 58 ${GROUND - height * 0.4}, 62 ${GROUND - height * 0.7}, 60 ${top}`} pathLength="1" />
        {joints.map(({ y, scale, i }) => (
          <g key={i} className="coffee-plant__pair" style={{ '--d': i }} transform={`translate(60 ${y.toFixed(1)})`}>
            <path className="coffee-plant__leaf" d={LEAF} transform={`rotate(-18) scale(${scale.toFixed(3)})`} />
            <path className="coffee-plant__leaf coffee-plant__leaf--left" d={LEAF} transform={`rotate(198) scale(${scale.toFixed(3)} ${(-scale).toFixed(3)})`} />
            {flowering && i < pairs - 1 && i % 2 === 0 && !producing && (
              <g className="coffee-plant__flowers">
                <circle cx="5" cy="-2" r="1.8" />
                <circle cx="-5" cy="-2" r="1.8" />
                <circle cx="0" cy="-4" r="1.6" />
              </g>
            )}
            {producing && i < pairs - 1 && (
              <g className="coffee-plant__cherries" style={{ '--d': i }}>
                <circle cx="4" cy="2" r="2.3" />
                <circle cx="-4" cy="2" r="2.3" />
                <circle cx="1" cy="4" r="2.1" className="coffee-plant__cherry--green" />
              </g>
            )}
          </g>
        ))}
        <path className="coffee-plant__bud" d={LEAF} transform={`translate(60 ${top.toFixed(1)}) rotate(-90) scale(0.38)`} />
      </g>
    </svg>
  );
}
