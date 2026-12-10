import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatMoney } from '../../../utils/format';
import { monthLabel } from '../../finance/finance-period';

const axisFormatter = new Intl.NumberFormat('es-CO', { notation: 'compact', maximumFractionDigits: 1 });

/**
 * Lo invertido cada mes (barras) y el acumulado (línea), Fase 34. Los importes
 * llegan como texto; se pasan a número SOLO para dibujar.
 */
export function InvestmentMonths({ months, currency }) {
  const data = months.map((m) => ({ month: m.month, amount: Number(m.amountBase), cumulative: Number(m.cumulative), raw: m }));
  return (
    <div className="coffee-chart">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
          <defs>
            <linearGradient id="coffee-bar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--coffee-leaf)" stopOpacity={0.95} />
              <stop offset="100%" stopColor="var(--coffee-leaf)" stopOpacity={0.45} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--color-border)" />
          <XAxis
            dataKey="month"
            tickFormatter={(m) => monthLabel(m, { short: true })}
            tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }}
            axisLine={{ stroke: 'var(--color-border-strong)' }}
            tickLine={false}
            interval="preserveStartEnd"
            minTickGap={12}
          />
          <YAxis yAxisId="month" width={52} tickFormatter={(v) => axisFormatter.format(v)} tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis yAxisId="total" orientation="right" width={52} tickFormatter={(v) => axisFormatter.format(v)} tick={{ fill: 'var(--color-text-subtle)', fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ fill: 'var(--color-surface-hover)' }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <div className="finance-chart__tooltip">
                  <p className="finance-chart__tooltip-title">{monthLabel(label, { long: true })}</p>
                  <p className="finance-chart__tooltip-row">
                    <span className="finance-chart__swatch" style={{ background: 'var(--coffee-leaf)' }} aria-hidden="true" />
                    Ese mes <strong className="tabular-nums">{formatMoney(payload[0].payload.raw.amountBase, currency)}</strong>
                  </p>
                  <p className="finance-chart__tooltip-row">
                    <span className="finance-chart__swatch" style={{ background: 'var(--coffee-cherry)' }} aria-hidden="true" />
                    Acumulado <strong className="tabular-nums">{formatMoney(payload[0].payload.raw.cumulative, currency)}</strong>
                  </p>
                </div>
              ) : null
            }
          />
          <Bar yAxisId="month" dataKey="amount" name="Ese mes" fill="url(#coffee-bar)" radius={[4, 4, 0, 0]} maxBarSize={28} animationDuration={700} />
          <Line yAxisId="total" dataKey="cumulative" name="Acumulado" stroke="var(--coffee-cherry)" strokeWidth={2.5} dot={false} type="monotone" animationDuration={1100} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
