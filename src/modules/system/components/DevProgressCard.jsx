import { CheckCircle2, CircleDashed, Hourglass, Rocket } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge } from '../../../components/Badge/Badge';
import { formatDateOnly } from '../../../utils/format';
import { DEV_PROGRESS, progressStats } from '../dev-progress';
import './DevProgressCard.css';

const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const TASK_ICONS = { approved: CheckCircle2, review: Hourglass, pending: CircleDashed };
const TASK_LABELS = { approved: 'Aprobada', review: 'Esperando aprobación', pending: 'Pendiente' };
const PHASE_LABELS = { approved: 'Aprobada', current: 'En curso', pending: 'Pendiente' };

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Cuenta de 0 al valor (solo visual); sin animación si el usuario la reduce. */
function useCountUp(target, duration = 1400) {
  const [value, setValue] = useState(() => (reducedMotion() ? target : 0));
  useEffect(() => {
    if (reducedMotion()) return undefined;
    let frame;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      setValue(target * (1 - (1 - t) ** 3)); // ease-out
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return value;
}

/**
 * «Avance del desarrollo» (solo en desarrollo): porcentaje total, la fase en
 * curso con sus tareas y la línea de las 30 fases. Datos de dev-progress.js.
 */
export function DevProgressCard() {
  const stats = progressStats(DEV_PROGRESS);
  const shown = useCountUp(stats.percent);
  const { current } = stats;

  return (
    <section className="dev-progress animate-in" aria-labelledby="dev-progress-title">
      <header className="dev-progress__header">
        <div>
          <h3 id="dev-progress-title" className="dev-progress__title">
            <Rocket aria-hidden="true" /> Avance del desarrollo
          </h3>
          <p className="dev-progress__subtitle">Según docs/PROGRESS.md · actualizado el {formatDateOnly(DEV_PROGRESS.updatedOn)}</p>
        </div>
        <Badge tone="warning" dot>
          Solo en desarrollo
        </Badge>
      </header>

      <div className="dev-progress__top">
        <div className="dev-progress__ring" role="img" aria-label={`${stats.percent} % del plan completado`}>
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <defs>
              <linearGradient id="dev-progress-gradient" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="var(--nx-blue-500, #008cff)" />
                <stop offset="100%" stopColor="var(--nx-cyan-400, #00e5ff)" />
              </linearGradient>
            </defs>
            <circle className="dev-progress__ring-track" cx="60" cy="60" r={RADIUS} />
            <circle
              className="dev-progress__ring-value"
              cx="60"
              cy="60"
              r={RADIUS}
              strokeDasharray={CIRCUMFERENCE}
              style={{ '--ring-from': CIRCUMFERENCE, '--ring-to': CIRCUMFERENCE * (1 - stats.percent / 100) }}
            />
          </svg>
          <span className="dev-progress__percent tabular-nums">
            {shown.toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
            <small>%</small>
          </span>
        </div>

        <div className="dev-progress__facts">
          <p className="dev-progress__now">
            Vamos en la <strong>Fase {current?.number}</strong> de {stats.total}
            {current && (
              <span>
                {' '}
                · {current.layer}: {current.title}
              </span>
            )}
          </p>
          <dl className="dev-progress__stats">
            <div>
              <dt>Aprobadas</dt>
              <dd className="tabular-nums">{stats.approved}</dd>
            </div>
            <div>
              <dt>En curso</dt>
              <dd className="tabular-nums">
                {stats.tasksApproved}/{stats.tasksTotal} <small>tareas</small>
              </dd>
            </div>
            <div>
              <dt>Faltan</dt>
              <dd className="tabular-nums">
                {stats.remaining} <small>fases</small>
              </dd>
            </div>
          </dl>

          {current?.tasks && (
            <ol className="dev-progress__tasks">
              {current.tasks.map((task, i) => {
                const Icon = TASK_ICONS[task.status];
                return (
                  <li key={task.id} className={`dev-progress__task dev-progress__task--${task.status} animate-in`} style={{ '--i': i + 2 }} title={TASK_LABELS[task.status]}>
                    <Icon aria-hidden="true" />
                    <span className="dev-progress__task-id">{task.id}</span>
                    <span className="dev-progress__task-title">{task.title}</span>
                    <span className="sr-only"> ({TASK_LABELS[task.status]})</span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>

      <ol className="dev-progress__track" aria-label="Fases del plan">
        {DEV_PROGRESS.phases.map((phase, i) => (
          <li
            key={phase.number}
            className={`dev-progress__phase dev-progress__phase--${phase.status}${phase.estimated ? ' dev-progress__phase--estimated' : ''}`}
            style={{ '--i': i }}
            title={`Fase ${phase.number} · ${phase.layer}: ${phase.title} — ${PHASE_LABELS[phase.status]}${phase.estimated ? ' (estimada)' : ''}`}
          >
            <span className="dev-progress__phase-number">{phase.number}</span>
            <span className="sr-only">
              {phase.layer}: {phase.title} — {PHASE_LABELS[phase.status]}
            </span>
          </li>
        ))}
      </ol>

      <footer className="dev-progress__footer">
        <span className="dev-progress__legend dev-progress__legend--approved">Aprobada</span>
        <span className="dev-progress__legend dev-progress__legend--current">En curso</span>
        <span className="dev-progress__legend dev-progress__legend--pending">Pendiente</span>
        <span className="dev-progress__next">
          {stats.inReview.length > 0
            ? `Esperando tu aprobación: ${stats.inReview.map((t) => t.id).join(', ')}.`
            : stats.nextTask
              ? `Siguiente: ${stats.nextTask.id} ${stats.nextTask.title}.`
              : null}{' '}
          Las fases {DEV_PROGRESS.phases.find((p) => p.estimated)?.number}–{stats.total} son una estimación.
        </span>
      </footer>
    </section>
  );
}
