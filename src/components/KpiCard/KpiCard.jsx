import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { Skeleton } from '../Skeleton/Skeleton';
import './KpiCard.css';

const TREND_ICONS = { up: TrendingUp, down: TrendingDown, flat: Minus };

/**
 * Indicador del dashboard.
 *
 * @param {string} label   Nombre del indicador ("Ingresos del mes").
 * @param {string} value   Valor ya formateado ("COP 12.480.000,00").
 * @param {import('react').ComponentType} icon  Icono de lucide-react.
 * @param {'primary'|'success'|'warning'|'danger'|'neutral'} tone
 * @param {{direction:'up'|'down'|'flat', label:string, positive?:boolean}} trend
 *        `positive` indica si la dirección es buena (un gasto que sube no lo es).
 * @param {string} hint    Texto pequeño al pie ("vs. mes anterior").
 * @param {boolean} loading Muestra skeleton mientras llegan los datos.
 */
export function KpiCard({ label, value, icon: Icon, tone = 'primary', trend, hint, loading = false }) {
  const TrendIcon = trend ? TREND_ICONS[trend.direction] ?? Minus : null;
  const trendQuality =
    !trend || trend.direction === 'flat' ? 'neutral' : trend.positive ? 'good' : 'bad';

  return (
    <article className={`kpi-card kpi-card--${tone}`} aria-busy={loading || undefined}>
      <header className="kpi-card__header">
        <p className="kpi-card__label">{label}</p>
        {Icon && (
          <span className="kpi-card__icon" aria-hidden="true">
            <Icon />
          </span>
        )}
      </header>

      {loading ? (
        <Skeleton width="70%" height="32px" className="kpi-card__skeleton" />
      ) : (
        <p className="kpi-card__value tabular-nums">{value}</p>
      )}

      {(trend || hint) && (
        <footer className="kpi-card__footer">
          {trend && !loading && (
            <span className={`kpi-card__trend kpi-card__trend--${trendQuality}`}>
              <TrendIcon aria-hidden="true" />
              {trend.label}
            </span>
          )}
          {hint && <span className="kpi-card__hint">{hint}</span>}
        </footer>
      )}
    </article>
  );
}
