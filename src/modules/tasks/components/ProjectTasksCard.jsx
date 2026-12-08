import { ArrowRight, ListChecks } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getTimeSummary, listTasks } from '../../../api/tasks.api';
import { Badge } from '../../../components/Badge/Badge';
import { Card } from '../../../components/Card/Card';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { addDays } from '../../../utils/dates';
import { formatDateOnly } from '../../../utils/format';
import { OPEN_STATUSES, TASK_STATUSES, hoursText, minutesHoursText } from '../task-labels';
import '../Tasks.css';

/** Todas las tareas del proyecto (páginas de 100). */
async function loadAll(projectId) {
  const rows = [];
  for (let page = 1; ; page += 1) {
    const result = await listTasks({ projectId, page, limit: 100 });
    rows.push(...result.rows);
    if (!result.meta || page >= result.meta.totalPages) return rows;
  }
}

/** "4.50" → 450 centésimas (entero, sin decimales de Number). */
const hundredths = (hours) => {
  const [whole, cents = '0'] = String(hours).split('.');
  return Number(whole) * 100 + Number(cents.padEnd(2, '0').slice(0, 2));
};

/**
 * Tareas del proyecto en su ficha (tasks.read): cuántas hay por estado, las
 * vencidas, las próximas a vencer, horas estimadas frente a registradas y las
 * que superan lo estimado. Las horas del proyecto incluyen las que no tienen tarea.
 */
export function ProjectTasksCard({ projectId, today, refreshKey }) {
  const [state, setState] = useState({ key: null, tasks: [], projectMinutes: null });
  const key = `${projectId}|${refreshKey}`;

  useEffect(() => {
    let active = true;
    Promise.all([
      loadAll(projectId),
      getTimeSummary({ groupBy: 'project', projectId, dateFrom: addDays(today, -730), dateTo: today }).catch(() => null),
    ]).then(([tasks, summary]) => active && setState({ key, tasks, projectMinutes: summary ? summary.totals.minutes : null }))
      .catch(() => active && setState({ key, tasks: [], projectMinutes: null }));
    return () => {
      active = false;
    };
  }, [projectId, today, key]);

  const loading = state.key !== key;
  const { tasks } = state;
  const counts = Object.fromEntries(Object.keys(TASK_STATUSES).map((s) => [s, tasks.filter((t) => t.status === s).length]));
  const open = tasks.filter((t) => OPEN_STATUSES.includes(t.status));
  const overdue = open.filter((t) => t.isOverdue);
  const upcoming = open.filter((t) => t.dueDate && !t.isOverdue).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 3);
  const over = tasks.filter((t) => t.overEstimate);
  const live = tasks.filter((t) => t.status !== 'cancelled');
  const estimated = live.reduce((sum, t) => sum + (t.estimatedHours ? hundredths(t.estimatedHours) : 0), 0);
  const loggedInTasks = tasks.reduce((sum, t) => sum + t.loggedMinutes, 0);
  const hundredthsText = (value) => hoursText(`${Math.floor(value / 100)}.${String(value % 100).padStart(2, '0')}`);

  return (
    <Card
      title="Tareas"
      actions={
        <Link to={`/tasks/board?projectId=${projectId}`} className="tsk-project__link">
          Tablero <ArrowRight aria-hidden="true" />
        </Link>
      }
    >
      {loading ? (
        <Skeleton height="140px" radius="10px" />
      ) : tasks.length === 0 ? (
        <p className="tsk-hours__empty">
          <ListChecks aria-hidden="true" /> Este proyecto aún no tiene tareas.
        </p>
      ) : (
        <div className="tsk-project">
          <ul className="tsk-project__counts">
            {Object.entries(TASK_STATUSES).map(([status, { label }]) => (
              <li key={status} className={`tsk-project__count tsk-project__count--${status}`}>
                <strong className="tabular-nums">{counts[status]}</strong>
                <span>{label}</span>
              </li>
            ))}
          </ul>

          {overdue.length > 0 && (
            <Link to={`/tasks?projectId=${projectId}`} className="tsk-project__alert">
              <Badge tone="danger">{overdue.length === 1 ? '1 vencida' : `${overdue.length} vencidas`}</Badge>
              <span>{overdue.map((t) => t.title).slice(0, 2).join(' · ')}{overdue.length > 2 ? '…' : ''}</span>
            </Link>
          )}

          <dl className="tsk-project__hours">
            <div>
              <dt>Estimadas</dt>
              <dd className="tabular-nums">{estimated ? hundredthsText(estimated) : '—'}</dd>
            </div>
            <div>
              <dt>Registradas en tareas</dt>
              <dd className="tabular-nums">{minutesHoursText(loggedInTasks)}</dd>
            </div>
            <div>
              <dt>Total del proyecto</dt>
              <dd className="tabular-nums">{state.projectMinutes === null ? '—' : minutesHoursText(state.projectMinutes)}</dd>
            </div>
          </dl>

          {upcoming.length > 0 && (
            <section className="tsk-project__section">
              <h4 className="tsk-project__title">Próximas a vencer</h4>
              <ul className="tsk-project__list">
                {upcoming.map((t) => (
                  <li key={t.id}>
                    <Link to={`/tasks/${t.id}`}>{t.title}</Link>
                    <span className="tabular-nums">{formatDateOnly(t.dueDate)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {over.length > 0 && (
            <section className="tsk-project__section">
              <h4 className="tsk-project__title">Superan lo estimado</h4>
              <ul className="tsk-project__list">
                {over.slice(0, 5).map((t) => (
                  <li key={t.id}>
                    <Link to={`/tasks/${t.id}`}>{t.title}</Link>
                    <span className="tabular-nums tsk-project__over">
                      {hoursText(t.loggedHours)} / {hoursText(t.estimatedHours)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </Card>
  );
}
