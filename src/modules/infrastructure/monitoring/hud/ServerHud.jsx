import { Cpu, Gauge, HardDrive, MemoryStick, Radio, ServerCog, Timer } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDateTime, formatNumber } from '../../../../utils/format';
import { timeAgo } from '../../../notifications/notification-labels';
import { agentStatusOf } from '../monitoring-labels';
import { HudGauge } from './HudGauge';
import { useNow } from './hud-hooks';
import './Hud.css';

/**
 * Panel HUD del monitoreo de un servidor: medidores de CPU, memoria y disco
 * con lo usado y lo libre, carga del sistema, tiempo encendido en vivo y
 * cuenta regresiva al próximo reporte del agente (cada 5 minutos). Todo sale
 * del último reporte real; los GB usados se derivan del % y el total
 * reportados.
 */
const REPORT_EVERY_MS = 5 * 60_000;

const gb = (value) => `${formatNumber(value, { maximumFractionDigits: value >= 100 ? 0 : 1 })} GB`;
const load = (value) => formatNumber(Number(value), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pad = (n) => String(n).padStart(2, '0');

/** Los tres medidores con sus textos, a partir del último reporte. */
function gaugesOf(latest, thresholds = {}) {
  const memTotal = latest ? latest.memoryTotalMb / 1024 : null;
  const memUsed = latest ? (Number(latest.memoryPct) / 100) * memTotal : null;
  const diskTotal = latest ? Number(latest.diskTotalGb) : null;
  const diskUsed = latest ? (Number(latest.diskPct) / 100) * diskTotal : null;
  return [
    {
      key: 'cpu',
      label: 'Procesador',
      icon: Cpu,
      value: latest?.cpuPct ?? null,
      threshold: thresholds.cpuAlertPct,
      primary: latest ? `Carga ${load(latest.load1)}` : null,
      secondary: latest ? 'Promedio del último minuto' : null,
    },
    {
      key: 'memory',
      label: 'Memoria RAM',
      icon: MemoryStick,
      value: latest?.memoryPct ?? null,
      threshold: thresholds.memoryAlertPct,
      primary: latest ? `${gb(memUsed)} de ${gb(memTotal)}` : null,
      secondary: latest ? `${gb(memTotal - memUsed)} libres` : null,
    },
    {
      key: 'disk',
      label: 'Disco',
      icon: HardDrive,
      value: latest?.diskPct ?? null,
      threshold: thresholds.diskAlertPct,
      primary: latest ? `${gb(diskUsed)} de ${gb(diskTotal)}` : null,
      secondary: latest ? `${gb(diskTotal - diskUsed)} libres` : null,
    },
  ];
}

/** Segundos encendido: en vivo mientras el agente reporta; si no, el último dato. */
function liveUptime(latest, monitor, now) {
  if (!latest) return null;
  const base = Number(latest.uptimeSeconds);
  if (monitor?.status !== 'reporting' || !monitor.lastReportAt) return base;
  return base + Math.max(0, Math.floor((now - new Date(monitor.lastReportAt).getTime()) / 1000));
}

function UptimeClock({ seconds }) {
  if (seconds === null) return <span className="hud-clock">—</span>;
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return (
    <span className="hud-clock tabular-nums" aria-label={`${d} días, ${h} horas y ${m} minutos`}>
      {d > 0 && (
        <>
          {d}
          <small>d</small>{' '}
        </>
      )}
      {`${pad(h)}:${pad(m)}`}
      <span className="hud-clock__sec">{`:${pad(s)}`}</span>
    </span>
  );
}

function NextReport({ monitor, now }) {
  if (monitor?.status !== 'reporting' || !monitor.lastReportAt) return null;
  const left = new Date(monitor.lastReportAt).getTime() + REPORT_EVERY_MS - now;
  const pct = Math.min(100, Math.max(0, 100 - (left / REPORT_EVERY_MS) * 100));
  return (
    <span className="hud-next" title={`Último reporte: ${formatDateTime(monitor.lastReportAt)}`}>
      <span className="hud-next__label">{left > 0 ? 'Próximo reporte en' : 'Recibiendo reporte'}</span>
      <span className="hud-next__time tabular-nums">{left > 0 ? `${pad(Math.floor(left / 60000))}:${pad(Math.floor((left % 60000) / 1000))}` : '··:··'}</span>
      <span className="hud-next__track" aria-hidden="true">
        <span className="hud-next__fill" style={{ width: `${pct}%` }} />
      </span>
    </span>
  );
}

function StatusChip({ monitor }) {
  const status = agentStatusOf(monitor);
  return (
    <span className={`hud-status hud-status--${status.tone}`}>
      <span className="hud-status__led" aria-hidden="true" />
      {status.label}
    </span>
  );
}

/** Panel completo, para la ficha del servidor. */
export function ServerHud({ monitor, latest }) {
  const now = useNow(1000);
  const gauges = gaugesOf(latest, monitor?.thresholds);
  const loads = latest ? [latest.load1, latest.load5, latest.load15].map(Number) : [];
  const loadScale = Math.max(1, ...loads);

  return (
    <div className="hud">
      <div className="hud__bar">
        <span className="hud__tag">
          <Radio aria-hidden="true" /> Telemetría
        </span>
        <StatusChip monitor={monitor} />
        <NextReport monitor={monitor} now={now} />
      </div>

      <div className="hud__gauges">
        {gauges.map((g, i) => (
          <HudGauge key={g.key} {...g} delay={i} />
        ))}
      </div>

      <div className="hud__stats">
        <div className="hud-tile">
          <span className="hud-tile__label">
            <Gauge aria-hidden="true" /> Carga del sistema
          </span>
          <div className="hud-loads">
            {['1 min', '5 min', '15 min'].map((name, i) => (
              <div key={name} className="hud-loads__col">
                <span className="hud-loads__value tabular-nums">{latest ? load(loads[i]) : '—'}</span>
                <span className="hud-loads__bar" aria-hidden="true">
                  <span style={{ height: `${latest ? Math.max(4, (loads[i] / loadScale) * 100) : 0}%`, '--i': i }} />
                </span>
                <span className="hud-loads__name">{name}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="hud-tile">
          <span className="hud-tile__label">
            <Timer aria-hidden="true" /> Encendido
          </span>
          <UptimeClock seconds={liveUptime(latest, monitor, now)} />
          <span className="hud-tile__meta">{monitor?.status === 'reporting' ? 'Contando en vivo desde el último reporte' : 'Según el último reporte'}</span>
        </div>
        <div className="hud-tile">
          <span className="hud-tile__label">
            <ServerCog aria-hidden="true" /> Equipo
          </span>
          <span className="hud-tile__value">{monitor?.reportedHostname || '—'}</span>
          <span className="hud-tile__meta">
            {monitor?.agentVersion ? `Agente v${monitor.agentVersion}` : 'Agente sin versión'}
            {monitor?.lastReportIp ? ` · ${monitor.lastReportIp}` : ''}
          </span>
        </div>
        <div className="hud-tile">
          <span className="hud-tile__label">
            <Radio aria-hidden="true" /> Último reporte
          </span>
          <span className="hud-tile__value">{monitor?.lastReportAt ? timeAgo(monitor.lastReportAt) : '—'}</span>
          <span className="hud-tile__meta">{monitor?.lastReportAt ? formatDateTime(monitor.lastReportAt) : 'Aún sin reportes'}</span>
        </div>
      </div>
    </div>
  );
}

/** Tarjeta compacta para el panel de monitoreo; lleva a la ficha del servidor. */
export function ServerHudCard({ server }) {
  const { monitor, latest } = server;
  const gauges = gaugesOf(latest, monitor?.thresholds);
  return (
    <Link to={`/infrastructure/servers/${server.id}`} className="hud hud--card">
      <div className="hud__bar">
        <span className="hud-card__name">{server.name}</span>
        <StatusChip monitor={monitor} />
      </div>
      <div className="hud__gauges hud__gauges--sm">
        {gauges.map((g, i) => (
          <HudGauge key={g.key} {...g} secondary={null} size="sm" delay={i} />
        ))}
      </div>
      <p className="hud-card__foot">
        {latest
          ? `Último reporte ${timeAgo(monitor.lastReportAt)}${monitor.reportedHostname ? ` · ${monitor.reportedHostname}` : ''}`
          : monitor
            ? 'Esperando el primer reporte del agente'
            : 'Sin agente: instálalo desde la ficha del servidor para ver datos'}
      </p>
    </Link>
  );
}
