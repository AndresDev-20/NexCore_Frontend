/**
 * Gráfica de un reporte (Fase 28, tarea 28.3). Se carga aparte (lazy) para que
 * Recharts no pese en la tabla. Los valores se convierten a número SOLO para
 * dibujar; tooltips y etiquetas se formatean del texto original. Colores
 * --chart-1 (azul) y --chart-2 (naranja), validados en ambos temas.
 */
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { createElement } from 'react';
import { compareDecimal } from '../../../utils/decimal';
import { formatMoney, formatNumber } from '../../../utils/format';
import { monthLabel } from '../../finance/finance-period';

const SERIES = ['var(--chart-1)', 'var(--chart-2)'];
const MUTED = 'var(--color-text-muted)';
const TICK = { fill: MUTED, fontSize: 12 };
const compact = new Intl.NumberFormat('es-CO', { notation: 'compact', maximumFractionDigits: 1 });
const toNumber = (value) => Number(value ?? 0);

/** Texto de un valor según la unidad de la medida. */
const valueText = (value, unit, currency) => (unit === 'money' ? formatMoney(value, currency) : formatNumber(value, { maximumFractionDigits: 2 }));
/** Etiqueta corta sobre la barra, sin moneda (va en el subtítulo de la gráfica): «1,8 M». */
const shortText = (value, unit) => (unit === 'money' ? compact.format(value) : formatNumber(value, { maximumFractionDigits: 1 }));

function TooltipBox({ title, rows }) {
  return (
    <div className="rpt-chart__tooltip">
      <p className="rpt-chart__tooltip-title">{title}</p>
      {rows.map((row) => (
        <p key={row.label} className="rpt-chart__tooltip-row">
          {row.color && <span className="rpt-chart__swatch" style={{ background: row.color }} aria-hidden="true" />}
          {row.label}
          <strong className="tabular-nums">{row.value}</strong>
        </p>
      ))}
    </div>
  );
}

/** «nov»; en enero y en el primer mes, con el año: «ene 26». */
const monthTick = (first) => (month) =>
  month.endsWith('-01') || month === first ? `${monthLabel(month, { short: true })} ${month.slice(2, 4)}` : monthLabel(month, { short: true });

/* ---------------------------------- por mes ---------------------------------- */

function MonthBars({ spec, report }) {
  const data = report.rows.map((row) => ({ month: row.group, raw: row, ...Object.fromEntries(spec.series.map((s) => [s.key, toNumber(row[s.key])])) }));
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 0 }} barGap={2} barCategoryGap="22%">
        <CartesianGrid vertical={false} stroke="var(--color-border)" />
        <XAxis dataKey="month" tickFormatter={monthTick(data[0]?.month)} tick={TICK} axisLine={{ stroke: 'var(--color-border-strong)' }} tickLine={false} interval="preserveStartEnd" minTickGap={8} />
        <YAxis width={56} tickFormatter={(v) => compact.format(v)} tick={TICK} axisLine={false} tickLine={false} />
        <Tooltip
          cursor={{ fill: 'var(--color-surface-hover)' }}
          content={({ active, payload, label }) =>
            active && payload?.length ? (
              <TooltipBox
                title={monthLabel(label, { long: true })}
                rows={spec.series.map((s, i) => ({ label: s.label, color: SERIES[i], value: valueText(payload[0].payload.raw[s.key], spec.unit, report.baseCurrency) }))}
              />
            ) : null
          }
        />
        <Legend verticalAlign="top" align="right" height={28} iconType="circle" iconSize={8} itemSorter={null} formatter={(value) => <span className="rpt-chart__legend">{value}</span>} />
        {spec.series.map((s, i) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.label}
            fill={SERIES[i]}
            stackId={spec.stacked ? 'stack' : undefined}
            stroke={spec.stacked ? 'var(--color-surface)' : undefined}
            strokeWidth={spec.stacked ? 2 : 0}
            radius={!spec.stacked || i === spec.series.length - 1 ? [4, 4, 0, 0] : 0}
            maxBarSize={28}
            animationDuration={500}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

/* ---------------------------------- ranking ---------------------------------- */

/** Nombre en una sola línea (Recharts parte el texto al ancho del eje); los largos se cortan con «…». */
function NameTick({ x, y, payload }) {
  const name = String(payload.value);
  return (
    <text x={x} y={y} dy={4} textAnchor="end" fill={MUTED} fontSize={12}>
      <title>{name}</title>
      {name.length > 30 ? `${name.slice(0, 29)}…` : name}
    </text>
  );
}

function RankingBars({ spec, report }) {
  const rows = [...report.rows]
    .filter((row) => compareDecimal(String(row[spec.measure.key] ?? '0'), '0') !== 0)
    .sort((a, b) => compareDecimal(String(b[spec.measure.key]), String(a[spec.measure.key])))
    .slice(0, spec.limit);
  if (!rows.length) return <p className="rpt-chart__empty">No hay valores para graficar con estos filtros.</p>;
  const nameKey = report.columns[0].key;
  const data = rows.map((row) => {
    const raw = row[spec.measure.key];
    return { name: String(row[nameKey]), value: toNumber(raw), raw, loss: String(raw).startsWith('-'), text: shortText(raw, spec.unit) };
  });
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, data.length * 32 + 16)}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 88, bottom: 0, left: 0 }} barCategoryGap="22%">
        <XAxis type="number" hide domain={[(min) => Math.min(0, min), (max) => Math.max(0, max)]} />
        <YAxis type="category" dataKey="name" width={210} tick={NameTick} axisLine={false} tickLine={false} />
        {spec.signed && <ReferenceLine x={0} stroke="var(--color-border-strong)" />}
        <Tooltip
          cursor={{ fill: 'var(--color-surface-hover)' }}
          content={({ active, payload }) =>
            active && payload?.length ? (
              <TooltipBox
                title={payload[0].payload.name}
                rows={[{ label: spec.measure.label, color: payload[0].payload.loss ? SERIES[1] : SERIES[0], value: valueText(payload[0].payload.raw, spec.unit, report.baseCurrency) }]}
              />
            ) : null
          }
        />
        <Bar dataKey="value" name={spec.measure.label} maxBarSize={18} animationDuration={500}>
          {data.map((d) => (
            <Cell key={d.name} fill={d.loss ? SERIES[1] : SERIES[0]} radius={d.loss ? [4, 0, 0, 4] : [0, 4, 4, 0]} />
          ))}
          <LabelList dataKey="text" position="right" fill={MUTED} fontSize={12} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/* ---------------------------------- tramos ---------------------------------- */

function BucketBars({ spec, report }) {
  const data = spec.items.map((item, i) => ({ ...item, value: toNumber(item.amount), overdue: i > 0, text: shortText(item.amount, 'money') }));
  if (data.every((d) => d.value === 0)) return <p className="rpt-chart__empty">No hay saldos abiertos con estos filtros.</p>;
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 20, right: 8, bottom: 0, left: 0 }} barCategoryGap="28%">
        <CartesianGrid vertical={false} stroke="var(--color-border)" />
        <XAxis dataKey="name" tick={TICK} axisLine={{ stroke: 'var(--color-border-strong)' }} tickLine={false} interval={0} />
        <YAxis width={56} tickFormatter={(v) => compact.format(v)} tick={TICK} axisLine={false} tickLine={false} />
        <Tooltip
          cursor={{ fill: 'var(--color-surface-hover)' }}
          content={({ active, payload }) =>
            active && payload?.length ? (
              <TooltipBox title={payload[0].payload.name} rows={[{ label: 'Saldo', color: payload[0].payload.overdue ? SERIES[1] : SERIES[0], value: formatMoney(payload[0].payload.amount, report.baseCurrency) }]} />
            ) : null
          }
        />
        <Bar dataKey="value" name="Saldo" maxBarSize={56} radius={[4, 4, 0, 0]} animationDuration={500}>
          {data.map((d) => (
            <Cell key={d.name} fill={d.overdue ? SERIES[1] : SERIES[0]} />
          ))}
          <LabelList dataKey="text" position="top" fill={MUTED} fontSize={12} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** La gráfica que indica el spec (ver report-charts.js). */
export function ReportChart({ spec, report }) {
  const chart = { months: MonthBars, ranking: RankingBars, buckets: BucketBars }[spec.kind];
  const unit = spec.unit === 'number' ? 'horas' : report.baseCurrency;
  let subtitle = `En ${unit}`;
  if (spec.kind === 'ranking' && report.rows.length > spec.limit) subtitle = `Los ${spec.limit} mayores de ${report.rows.length} · en ${unit}`;
  if (spec.kind === 'buckets') subtitle = `En ${report.baseCurrency} · al día en azul, vencido en naranja`;
  return (
    <figure className="rpt-chart">
      <figcaption className="rpt-chart__caption">
        <span className="rpt-chart__title">{spec.title}</span>
        <span className="rpt-chart__subtitle">{subtitle}</span>
      </figcaption>
      {chart ? createElement(chart, { spec, report }) : null}
    </figure>
  );
}

export default ReportChart;
