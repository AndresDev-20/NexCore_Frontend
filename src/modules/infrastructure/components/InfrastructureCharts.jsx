import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatMoney } from '../../../utils/format';

/** Eje sin moneda (va en el subtítulo): 1.200.000 → '1,2 M'. */
const axisFormatter = new Intl.NumberFormat('es-CO', { notation: 'compact', maximumFractionDigits: 1 });

const SERIES = [
  { key: 'allocatedToProjects', label: 'Asignado a proyectos', color: 'var(--color-primary)' },
  { key: 'general', label: 'Costo general', color: 'var(--color-steel)' },
];

/**
 * Costo real de cada servidor en el período: lo asignado a proyectos y lo
 * general, apilados. Los importes llegan como texto; se convierten a número
 * SOLO para dibujar (el tooltip muestra el texto original formateado).
 * rows: [{ id, name, real: { subtotal, allocatedToProjects, general } }]
 */
export function ServerCostBars({ rows, currency }) {
  const data = rows.map((r) => ({
    name: r.name,
    allocatedToProjects: Number(r.real.allocatedToProjects),
    general: Number(r.real.general),
    raw: r.real,
  }));
  const height = Math.max(160, data.length * 44 + 60);

  return (
    <figure className="infra-chart">
      <figcaption className="infra-chart__caption">
        <span className="infra-chart__title">Costo real por servidor</span>
        <span className="infra-chart__description">Subtotal de sus cuentas por pagar en el período, en {currency}.</span>
      </figcaption>
      <div className="infra-chart__canvas" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 8, right: 16, bottom: 0, left: 8 }} barCategoryGap="28%">
            <CartesianGrid horizontal={false} stroke="var(--color-border)" />
            <XAxis
              type="number"
              tickFormatter={(value) => axisFormatter.format(value)}
              tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }}
              axisLine={{ stroke: 'var(--color-border-strong)' }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={110}
              tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: 'var(--color-surface-hover)' }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <div className="infra-chart__tooltip">
                    <p className="infra-chart__tooltip-title">{label}</p>
                    {SERIES.map((s) => (
                      <p key={s.key} className="infra-chart__tooltip-row">
                        <span className="infra-chart__swatch" style={{ background: s.color }} aria-hidden="true" />
                        {s.label}
                        <strong className="tabular-nums">{formatMoney(payload[0].payload.raw[s.key], currency)}</strong>
                      </p>
                    ))}
                    <p className="infra-chart__tooltip-row infra-chart__tooltip-row--total">
                      Total
                      <strong className="tabular-nums">{formatMoney(payload[0].payload.raw.subtotal, currency)}</strong>
                    </p>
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
              formatter={(value) => <span className="infra-chart__legend">{value}</span>}
            />
            {SERIES.map((s, index) => (
              <Bar key={s.key} dataKey={s.key} name={s.label} stackId="cost" fill={s.color} maxBarSize={26} radius={index === SERIES.length - 1 ? [0, 4, 4, 0] : 0} animationDuration={600} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
