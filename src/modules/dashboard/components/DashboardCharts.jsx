/**
 * Gráficas del Dashboard (Fase 26, tarea 26.3). Se cargan aparte (lazy) para
 * que Recharts no pese en la primera carga.
 *
 * Los importes llegan como texto decimal: se convierten a número SOLO para
 * dibujar; lo que se lee (tooltips y etiquetas) se formatea del texto original.
 * Colores: --chart-1 (azul) y --chart-2 (naranja), validados para daltonismo y
 * contraste en ambos temas; el texto nunca usa el color de la serie.
 */
import {
  Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { addDecimal, multiplyDecimal } from '../../../utils/decimal';
import { formatMoney, formatNumber, formatPercent } from '../../../utils/format';
import { monthLabel } from '../../finance/finance-period';
import { PROJECT_STATUSES, STATUS_ORDER } from '../../projects/project-labels';
import { isBelowZero, marginText } from '../dashboard-money';

const SERIES_1 = 'var(--chart-1)';
const SERIES_2 = 'var(--chart-2)';
const MUTED = 'var(--color-text-muted)';
const TICK = { fill: MUTED, fontSize: 12 };

/** Eje sin moneda (va en el subtítulo): 1.200.000 → «1,2 M». */
const compact = new Intl.NumberFormat('es-CO', { notation: 'compact', maximumFractionDigits: 1 });
const axisMoney = (value) => compact.format(value);
const toNumber = (value) => Number(value ?? 0);
const shareText = (share) => (share === null || share === undefined ? '—' : formatPercent(multiplyDecimal('100', share)));

/* --------------------------------- piezas --------------------------------- */

function ChartCard({ title, description, children, empty }) {
  return (
    <figure className="dash-chart">
      <figcaption className="dash-chart__caption">
        <span className="dash-chart__title">{title}</span>
        {description && <span className="dash-chart__description">{description}</span>}
      </figcaption>
      {empty ? <p className="dash-chart__empty">{empty}</p> : children}
    </figure>
  );
}

function TooltipBox({ title, rows }) {
  return (
    <div className="dash-chart__tooltip">
      <p className="dash-chart__tooltip-title">{title}</p>
      {rows.map((row) => (
        <p key={row.label} className="dash-chart__tooltip-row">
          {row.color && <span className="dash-chart__swatch" style={{ background: row.color }} aria-hidden="true" />}
          {row.label}
          <strong className="tabular-nums">{row.value}</strong>
        </p>
      ))}
    </div>
  );
}

const legend = (
  <Legend
    verticalAlign="top"
    align="right"
    height={28}
    iconType="circle"
    iconSize={8}
    itemSorter={null}
    formatter={(value) => <span className="dash-chart__legend">{value}</span>}
  />
);

/** «nov»; en enero y en el primer mes, con el año: «ene 26». */
const monthTick = (first) => (month) =>
  month.endsWith('-01') || month === first ? `${monthLabel(month, { short: true })} ${month.slice(2, 4)}` : monthLabel(month, { short: true });

const monthAxis = (rows) => (
  <XAxis
    dataKey="month"
    tickFormatter={monthTick(rows[0]?.month)}
    tick={TICK}
    axisLine={{ stroke: 'var(--color-border-strong)' }}
    tickLine={false}
    interval="preserveStartEnd"
    minTickGap={8}
  />
);

const moneyAxis = <YAxis width={56} tickFormatter={axisMoney} tick={TICK} axisLine={false} tickLine={false} />;
const grid = <CartesianGrid vertical={false} stroke="var(--color-border)" />;
const allZero = (rows, keys) => rows.every((row) => keys.every((key) => toNumber(row[key]) === 0));

/* ------------------------- ingresos frente a gastos ------------------------- */

/** Facturado frente a causado por mes (sin IVA). */
export function IncomeExpenseChart({ months, currency }) {
  const data = months.map((m) => ({ month: m.month, invoiced: toNumber(m.invoiced), incurred: toNumber(m.incurred), raw: m }));
  return (
    <ChartCard
      title="Ingresos frente a gastos"
      description={`Facturado y causado por mes, sin IVA · ${currency}`}
      empty={allZero(months, ['invoiced', 'incurred']) && 'Sin facturación ni gastos en el período.'}
    >
      <div className="dash-chart__canvas">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 0 }} barGap={2} barCategoryGap="22%">
            {grid}
            {monthAxis(months)}
            {moneyAxis}
            <Tooltip
              cursor={{ fill: 'var(--color-surface-hover)' }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <TooltipBox
                    title={monthLabel(label, { long: true })}
                    rows={[
                      { label: 'Facturado', color: SERIES_1, value: formatMoney(payload[0].payload.raw.invoiced, currency) },
                      { label: 'Causado', color: SERIES_2, value: formatMoney(payload[0].payload.raw.incurred, currency) },
                      { label: 'Utilidad', value: formatMoney(payload[0].payload.raw.profit, currency) },
                    ]}
                  />
                ) : null
              }
            />
            {legend}
            <Bar dataKey="invoiced" name="Facturado" fill={SERIES_1} radius={[4, 4, 0, 0]} maxBarSize={28} animationDuration={600} />
            <Bar dataKey="incurred" name="Causado" fill={SERIES_2} radius={[4, 4, 0, 0]} maxBarSize={28} animationDuration={600} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

/* --------------------------- utilidad y flujo neto --------------------------- */

/** Evolución de la utilidad (causación) y del flujo neto (caja), con la línea del cero. */
export function ProfitCashChart({ months, currency }) {
  const data = months.map((m) => ({ month: m.month, profit: toNumber(m.profit), netCashFlow: toNumber(m.netCashFlow), raw: m }));
  return (
    <ChartCard
      title="Evolución financiera"
      description={`Utilidad (cobrado − pagado, sin IVA) y flujo neto (recibido − pagado − retiros) · ${currency}`}
      empty={allZero(months, ['profit', 'netCashFlow']) && 'Sin movimientos en el período.'}
    >
      <div className="dash-chart__canvas">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 4, right: 12, bottom: 0, left: 0 }}>
            {grid}
            {monthAxis(months)}
            {moneyAxis}
            <ReferenceLine y={0} stroke="var(--color-border-strong)" />
            <Tooltip
              cursor={{ stroke: 'var(--color-border-strong)' }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <TooltipBox
                    title={monthLabel(label, { long: true })}
                    rows={[
                      { label: 'Utilidad', color: SERIES_1, value: formatMoney(payload[0].payload.raw.profit, currency) },
                      { label: 'Flujo neto', color: SERIES_2, value: formatMoney(payload[0].payload.raw.netCashFlow, currency) },
                      { label: 'Recibido', value: formatMoney(payload[0].payload.raw.received, currency) },
                      { label: 'Pagado', value: formatMoney(payload[0].payload.raw.paid, currency) },
                    ]}
                  />
                ) : null
              }
            />
            {legend}
            <Line type="monotone" dataKey="profit" name="Utilidad" stroke={SERIES_1} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} animationDuration={600} />
            <Line type="monotone" dataKey="netCashFlow" name="Flujo neto" stroke={SERIES_2} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} animationDuration={600} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

/* --------------------------- ingresos recurrentes --------------------------- */

/** Facturado de servicios recurrentes frente al resto, apilado por mes. */
export function RecurringRevenueChart({ rows, currency }) {
  const data = rows.map((r) => ({ month: r.month, recurring: toNumber(r.recurring), other: toNumber(r.other), raw: r }));
  return (
    <ChartCard
      title="Ingresos recurrentes"
      description={`Facturado por servicios recurrentes frente al resto, sin IVA · ${currency}`}
      empty={allZero(rows, ['recurring', 'other']) && 'Sin facturación en el período.'}
    >
      <div className="dash-chart__canvas">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 0 }} barCategoryGap="28%">
            {grid}
            {monthAxis(rows)}
            {moneyAxis}
            <Tooltip
              cursor={{ fill: 'var(--color-surface-hover)' }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <TooltipBox
                    title={monthLabel(label, { long: true })}
                    rows={[
                      { label: 'Recurrente', color: SERIES_1, value: formatMoney(payload[0].payload.raw.recurring, currency) },
                      { label: 'Otros', color: SERIES_2, value: formatMoney(payload[0].payload.raw.other, currency) },
                      { label: 'Total', value: formatMoney(payload[0].payload.raw.total, currency) },
                    ]}
                  />
                ) : null
              }
            />
            {legend}
            {/* El borde del color de la superficie separa los dos segmentos (2 px). */}
            <Bar dataKey="recurring" name="Recurrente" stackId="revenue" fill={SERIES_1} stroke="var(--color-surface)" strokeWidth={2} maxBarSize={32} animationDuration={600} />
            <Bar dataKey="other" name="Otros" stackId="revenue" fill={SERIES_2} stroke="var(--color-surface)" strokeWidth={2} radius={[4, 4, 0, 0]} maxBarSize={32} animationDuration={600} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

/* --------------------------- gastos por categoría --------------------------- */

const TOP_CATEGORIES = 7;

/** Gastos causados del período por categoría (mayor a menor); el resto en «Otras». */
export function ExpensesByCategoryChart({ expenses, currency, months }) {
  const top = expenses.categories.slice(0, TOP_CATEGORIES);
  const rest = expenses.categories.slice(TOP_CATEGORIES);
  const rows = rest.length
    ? [
        ...top,
        {
          categoryId: 'other',
          name: `Otras (${rest.length})`,
          amount: rest.reduce((sum, c) => addDecimal(sum, c.amount), '0.00'),
          documents: rest.reduce((sum, c) => sum + c.documents, 0),
          share: null,
        },
      ]
    : top;
  const data = rows.map((r) => ({ ...r, value: toNumber(r.amount), label: formatMoney(r.amount, currency, { compact: true }) }));
  const height = Math.max(160, data.length * 36 + 24);

  return (
    <ChartCard
      title="Distribución de gastos"
      description={`Causado de los últimos ${months} meses por categoría · total ${formatMoney(expenses.total, currency)}`}
      empty={!rows.length && 'Sin gastos en el período.'}
    >
      <div className="dash-chart__canvas" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 96, bottom: 0, left: 0 }} barCategoryGap="24%">
            <XAxis type="number" hide />
            <YAxis type="category" dataKey="name" width={132} tick={TICK} axisLine={false} tickLine={false} />
            <Tooltip
              cursor={{ fill: 'var(--color-surface-hover)' }}
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <TooltipBox
                    title={payload[0].payload.name}
                    rows={[
                      { label: 'Causado', color: SERIES_1, value: formatMoney(payload[0].payload.amount, currency) },
                      { label: 'Participación', value: payload[0].payload.share === null ? 'Varias categorías' : shareText(payload[0].payload.share) },
                      { label: 'Cuentas por pagar', value: formatNumber(payload[0].payload.documents) },
                    ]}
                  />
                ) : null
              }
            />
            <Bar dataKey="value" name="Causado" fill={SERIES_1} radius={[0, 4, 4, 0]} maxBarSize={20} animationDuration={600}>
              <LabelList dataKey="label" position="right" className="dash-chart__bar-label" fill={MUTED} fontSize={12} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

/* -------------------------- rentabilidad por proyecto -------------------------- */

/** Margen acumulado de los proyectos con más movimiento; las pérdidas en naranja. */
export function ProjectProfitabilityChart({ profitability, currency }) {
  const data = profitability.projects.map((p) => ({
    ...p,
    label: p.code,
    value: toNumber(p.margin),
    text: formatMoney(p.margin, currency, { compact: true }),
    loss: isBelowZero(p.margin),
  }));
  const height = Math.max(160, data.length * 34 + 24);
  const description = profitability.withActivity
    ? `Utilidad acumulada (facturado − costos directos, servidores y horas) de los ${data.length} con más movimiento · ${profitability.withLoss} de ${profitability.withActivity} con pérdida · ${currency}`
    : null;

  return (
    <ChartCard title="Rentabilidad por proyecto" description={description} empty={!data.length && 'Ningún proyecto tiene facturación ni costos todavía.'}>
      <div className="dash-chart__canvas" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 96, bottom: 0, left: 0 }} barCategoryGap="24%">
            <XAxis type="number" hide domain={[(min) => Math.min(0, min), (max) => Math.max(0, max)]} />
            <YAxis type="category" dataKey="label" width={96} tick={TICK} axisLine={false} tickLine={false} />
            <ReferenceLine x={0} stroke="var(--color-border-strong)" />
            <Tooltip
              cursor={{ fill: 'var(--color-surface-hover)' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload;
                return (
                  <TooltipBox
                    title={`${p.code} · ${p.name}`}
                    rows={[
                      { label: 'Facturado', value: formatMoney(p.invoiced, currency) },
                      { label: 'Costos', value: formatMoney(p.totalCosts, currency) },
                      { label: p.loss ? 'Pérdida' : 'Utilidad', color: p.loss ? SERIES_2 : SERIES_1, value: formatMoney(p.margin, currency) },
                      { label: 'Margen', value: marginText(p.marginRatio) },
                    ]}
                  />
                );
              }}
            />
            <Bar dataKey="value" name="Utilidad" maxBarSize={18} animationDuration={600}>
              {data.map((p) => (
                <Cell key={p.id} fill={p.loss ? SERIES_2 : SERIES_1} radius={p.loss ? [4, 0, 0, 4] : [0, 4, 4, 0]} />
              ))}
              <LabelList dataKey="text" position="right" fill={MUTED} fontSize={12} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="dash-chart__note">
        <span className="dash-chart__swatch" style={{ background: SERIES_1 }} aria-hidden="true" /> Utilidad
        <span className="dash-chart__swatch" style={{ background: SERIES_2 }} aria-hidden="true" /> Pérdida
      </p>
    </ChartCard>
  );
}

/* ---------------------------- estado de los proyectos ---------------------------- */

/** Proyectos visibles por estado (solo los estados con proyectos). */
export function ProjectStatusChart({ projects }) {
  const data = STATUS_ORDER.filter((status) => projects.byStatus[status] > 0).map((status) => ({
    status,
    name: PROJECT_STATUSES[status].label,
    value: projects.byStatus[status],
  }));
  const height = Math.max(160, data.length * 32 + 24);
  return (
    <ChartCard
      title="Estado de los proyectos"
      description={`${projects.scope === 'own' ? 'Tus proyectos' : 'Todos los proyectos'} sin archivar · ${formatNumber(projects.total)} en total`}
      empty={!data.length && 'Todavía no hay proyectos.'}
    >
      <div className="dash-chart__canvas" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 40, bottom: 0, left: 0 }} barCategoryGap="24%">
            <XAxis type="number" hide allowDecimals={false} />
            <YAxis type="category" dataKey="name" width={112} tick={TICK} axisLine={false} tickLine={false} />
            <Tooltip
              cursor={{ fill: 'var(--color-surface-hover)' }}
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <TooltipBox title={payload[0].payload.name} rows={[{ label: 'Proyectos', color: SERIES_1, value: formatNumber(payload[0].payload.value) }]} />
                ) : null
              }
            />
            <Bar dataKey="value" name="Proyectos" fill={SERIES_1} radius={[0, 4, 4, 0]} maxBarSize={18} animationDuration={600}>
              <LabelList dataKey="value" position="right" fill={MUTED} fontSize={12} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
