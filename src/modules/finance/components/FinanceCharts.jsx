import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatMoney } from '../../../utils/format';
import { monthLabel } from '../finance-period';

/** Eje Y sin moneda (va en el subtítulo): 1.200.000 → '1,2 M'. */
const axisFormatter = new Intl.NumberFormat('es-CO', { notation: 'compact', maximumFractionDigits: 1 });

/**
 * Gráfica mensual de dos series (p. ej. facturado vs. causado).
 * Los importes llegan como texto; se convierten a número SOLO para dibujar
 * (las cifras que se leen siempre vienen formateadas del texto original).
 *
 * series: [{ key, label, color }] — color es una variable CSS (var(--…)).
 */
export function MonthlyBars({ months, series, currency, title, description }) {
  const data = months.map((m) => ({
    month: m.month,
    ...Object.fromEntries(series.map((s) => [s.key, Number(m[s.key])])),
    raw: m,
  }));
  const single = months.length === 1;

  return (
    <figure className="finance-chart">
      <figcaption className="finance-chart__caption">
        <span className="finance-chart__title">{title}</span>
        {description && <span className="finance-chart__description">{description}</span>}
      </figcaption>
      <div className="finance-chart__canvas">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }} barGap={4} barCategoryGap={single ? '35%' : '22%'}>
            <CartesianGrid vertical={false} stroke="var(--color-border)" />
            <XAxis
              dataKey="month"
              tickFormatter={(m) => monthLabel(m, { short: months.length > 6 })}
              tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }}
              axisLine={{ stroke: 'var(--color-border-strong)' }}
              tickLine={false}
            />
            <YAxis
              width={56}
              tickFormatter={(value) => axisFormatter.format(value)}
              tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: 'var(--color-surface-hover)' }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <div className="finance-chart__tooltip">
                    <p className="finance-chart__tooltip-title">{monthLabel(label, { long: true })}</p>
                    {series.map((s) => (
                      <p key={s.key} className="finance-chart__tooltip-row">
                        <span className="finance-chart__swatch" style={{ background: s.color }} aria-hidden="true" />
                        {s.label}
                        <strong className="tabular-nums">{formatMoney(payload[0].payload.raw[s.key], currency)}</strong>
                      </p>
                    ))}
                  </div>
                ) : null
              }
            />
            <Legend
              verticalAlign="top"
              align="right"
              height={28}
              iconType="circle"
              iconSize={8}
              itemSorter={null}
              formatter={(value) => <span className="finance-chart__legend">{value}</span>}
            />
            {series.map((s) => (
              <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={36} animationDuration={600} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
