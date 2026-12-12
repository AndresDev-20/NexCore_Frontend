import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from 'recharts';
import { METRIC_LABELS, msText, pctText } from './monitoring-labels';

/**
 * Gráficas del monitoreo (Fase 29). Una sola serie por gráfica (el título la
 * nombra; sin leyenda), color --chart-1 (validado en claro y oscuro), línea de
 * 2 px, cuadrícula y ejes discretos, y tooltip con la hora en la zona de la
 * empresa. Los valores llegan como texto y se convierten a número SOLO para
 * dibujar; el tooltip muestra el valor formateado.
 */
const SERIES = 'var(--chart-1)';
const DAY_MS = 86_400_000;

/** Formatos del eje y del tooltip. Por día, el tooltip muestra solo la fecha. */
function timeFormatters(timeZone, spanMs, granularity) {
  const short = spanMs <= DAY_MS * 1.1 ? { hour: '2-digit', minute: '2-digit', hour12: false } : { day: 'numeric', month: 'short' };
  const axis = new Intl.DateTimeFormat('es-CO', { ...short, timeZone });
  const full = new Intl.DateTimeFormat(
    'es-CO',
    granularity === 'day' ? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone } : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone }
  );
  return { axis: (t) => axis.format(t).replace('.', ''), full: (t) => full.format(t).replace('.', '') };
}

const PERIOD = { hour: 'hora', day: 'día' };

const num = (value) => (value === null || value === undefined ? null : Number(value));

function Frame({ title, description, empty, height = 180, children }) {
  return (
    <figure className="mon-chart">
      <figcaption className="mon-chart__caption">
        <span className="mon-chart__title">{title}</span>
        {description && <span className="mon-chart__description">{description}</span>}
      </figcaption>
      {empty ? (
        <p className="mon-chart__empty">{empty}</p>
      ) : (
        <div className="mon-chart__canvas" style={{ height }}>
          {children}
        </div>
      )}
    </figure>
  );
}

function TooltipBox({ title, rows }) {
  return (
    <div className="infra-chart__tooltip">
      <p className="infra-chart__tooltip-title">{title}</p>
      {rows.map((row) => (
        <p key={row.label} className="infra-chart__tooltip-row">
          {row.color && <span className="infra-chart__swatch" style={{ background: row.color }} aria-hidden="true" />}
          {row.label}
          <strong>{row.value}</strong>
        </p>
      ))}
    </div>
  );
}

const grid = <CartesianGrid vertical={false} stroke="var(--color-border)" />;
const axisTick = { fill: 'var(--color-text-muted)', fontSize: 11 };

function timeAxis(data, fmt) {
  return (
    <XAxis
      dataKey="t"
      type="number"
      scale="time"
      domain={['dataMin', 'dataMax']}
      tickFormatter={fmt.axis}
      tick={axisTick}
      axisLine={{ stroke: 'var(--color-border-strong)' }}
      tickLine={false}
      minTickGap={28}
    />
  );
}

/**
 * Uso de CPU, memoria o disco (0–100 %) con la línea del umbral.
 * metric: 'cpu' | 'memory' | 'disk'. Detalle: un punto por reporte; por hora:
 * el promedio (disco: el máximo) y en el tooltip también el máximo.
 */
export function UsageChart({ metric, points, granularity, threshold, timeZone }) {
  const raw = granularity === 'raw';
  const fields = {
    cpu: raw ? ['cpuPct'] : ['cpuAvg', 'cpuMax'],
    memory: raw ? ['memoryPct'] : ['memoryAvg', 'memoryMax'],
    disk: raw ? ['diskPct'] : ['diskMax', 'diskMax'],
  }[metric];
  const data = points.map((p) => ({ t: new Date(p.at).getTime(), value: num(p[fields[0]]), max: num(p[fields[1] ?? fields[0]]), raw: p }));
  const span = data.length > 1 ? data[data.length - 1].t - data[0].t : DAY_MS;
  const fmt = timeFormatters(timeZone, span, granularity);
  const label = METRIC_LABELS[metric];
  const description = raw ? 'Cada reporte del agente' : `${metric === 'disk' ? 'Máximo' : 'Promedio'} de cada ${PERIOD[granularity]}`;

  return (
    <Frame title={label} description={description} empty={data.length === 0 && 'Sin datos en este rango.'}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          {grid}
          {timeAxis(data, fmt)}
          <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(v) => `${v}%`} tick={axisTick} axisLine={false} tickLine={false} width={44} />
          {threshold && (
            <ReferenceLine
              y={threshold}
              stroke="var(--color-text-muted)"
              strokeDasharray="4 4"
              label={{ value: `Umbral ${threshold} %`, position: 'insideTopRight', fill: 'var(--color-text-muted)', fontSize: 11 }}
            />
          )}
          <Tooltip
            cursor={{ stroke: 'var(--color-border-strong)' }}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <TooltipBox
                  title={fmt.full(payload[0].payload.t)}
                  rows={
                    raw || metric === 'disk'
                      ? [{ label, color: SERIES, value: pctText(payload[0].payload.value) }]
                      : [
                          { label: `${label} promedio`, color: SERIES, value: pctText(payload[0].payload.value) },
                          { label: 'Máximo', value: pctText(payload[0].payload.max) },
                          { label: 'Reportes', value: String(payload[0].payload.raw.samples) },
                        ]
                  }
                />
              ) : null
            }
          />
          <defs>
            <linearGradient id={`usage-fill-${metric}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" style={{ stopColor: SERIES, stopOpacity: 0.35 }} />
              <stop offset="100%" style={{ stopColor: SERIES, stopOpacity: 0 }} />
            </linearGradient>
          </defs>
          <Area type="monotone" dataKey="value" name={label} stroke={SERIES} strokeWidth={2} fill={`url(#usage-fill-${metric})`} dot={false} activeDot={{ r: 4, stroke: SERIES, fill: 'var(--color-bg-elevated)', strokeWidth: 2 }} animationDuration={900} connectNulls={false} style={{ filter: 'drop-shadow(0 0 4px var(--chart-1))' }} />
        </ComposedChart>
      </ResponsiveContainer>
    </Frame>
  );
}

/**
 * Tiempo de respuesta de un sitio. Detalle: cada revisión correcta como línea
 * y las fallidas como marcas rojas sobre el eje (con su motivo en el tooltip).
 * Por hora: el promedio de las correctas y, en el tooltip, fallos y máximo.
 */
export function ResponseChart({ points, granularity, timeZone }) {
  const raw = granularity === 'raw';
  const data = points.map((p) =>
    raw
      ? { t: new Date(p.at).getTime(), value: p.ok ? p.responseMs : null, fail: p.ok ? null : 0, raw: p }
      : { t: new Date(p.at).getTime(), value: p.avgMs, fail: p.failures > 0 ? 0 : null, raw: p }
  );
  const span = data.length > 1 ? data[data.length - 1].t - data[0].t : DAY_MS;
  const fmt = timeFormatters(timeZone, span, granularity);

  return (
    <Frame
      title="Tiempo de respuesta"
      description={raw ? 'Cada revisión; en rojo, las que fallaron' : `Promedio de cada ${PERIOD[granularity]}; en rojo, ${granularity === 'day' ? 'días' : 'horas'} con fallos`}
      empty={data.length === 0 && 'Sin revisiones en este rango.'}
      height={220}
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          {grid}
          {timeAxis(data, fmt)}
          <YAxis tickFormatter={(v) => msText(v)} tick={axisTick} axisLine={false} tickLine={false} width={56} />
          <Tooltip
            cursor={{ stroke: 'var(--color-border-strong)' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload.raw;
              const title = fmt.full(payload[0].payload.t);
              if (raw) {
                return (
                  <TooltipBox
                    title={title}
                    rows={p.ok ? [{ label: 'Respuesta', color: SERIES, value: `${msText(p.responseMs)} · ${p.statusCode}` }] : [{ label: 'Falló', color: 'var(--color-danger)', value: p.statusCode ? `Respondió ${p.statusCode}` : 'Sin respuesta' }]}
                  />
                );
              }
              return (
                <TooltipBox
                  title={title}
                  rows={[
                    { label: 'Promedio', color: SERIES, value: msText(p.avgMs) },
                    { label: 'Máximo', value: msText(p.maxMs) },
                    { label: 'Revisiones', value: String(p.checks) },
                    { label: 'Fallos', color: p.failures ? 'var(--color-danger)' : undefined, value: String(p.failures) },
                  ]}
                />
              );
            }}
          />
          <Line type="monotone" dataKey="value" name="Respuesta" stroke={SERIES} strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} connectNulls={false} />
          <Scatter dataKey="fail" name="Fallos" fill="var(--color-danger)" shape={(props) => (props.payload.fail === null ? null : <circle cx={props.cx} cy={props.cy} r={4} fill="var(--color-danger)" stroke="var(--color-bg-elevated)" strokeWidth={2} />)} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </Frame>
  );
}
