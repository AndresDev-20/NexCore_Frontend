import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { listTasks } from '../../../api/tasks.api';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Select } from '../../../components/Form/Select';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { Switch } from '../../../components/Switch/Switch';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { addDays, mondayOf, todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly } from '../../../utils/format';
import { useTaskLookups } from '../hooks/useTaskLookups';
import { OPEN_STATUSES, TASK_PRIORITIES, TASK_STATUSES } from '../task-labels';

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MAX_PER_DAY = 3;

/** Primer y último día de un mes 'AAAA-MM'. */
function monthRange(ym) {
  const [y, m] = ym.split('-').map(Number);
  const first = `${ym}-01`;
  const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  return { first, last };
}
const shiftMonth = (ym, delta) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
};

/** Tareas con fecha límite en el rango (todas las páginas). */
async function loadRange(params) {
  const rows = [];
  for (let page = 1; ; page += 1) {
    const result = await listTasks({ ...params, page, limit: 100 });
    rows.push(...result.rows);
    if (!result.meta || page >= result.meta.totalPages) return rows;
  }
}

/**
 * Calendario de tareas por fecha límite (mes). Abiertas por defecto; las
 * cerradas se pueden mostrar atenuadas. En el celular se ve como agenda.
 */
export function TaskCalendarPage() {
  const { user: me, can } = useAuth();
  const toast = useToast();
  const { lookups } = useTaskLookups();
  const [searchParams, setSearchParams] = useSearchParams();
  const today = todayIn(me.company?.timezone);
  const month = /^\d{4}-\d{2}$/.test(searchParams.get('month') ?? '') ? searchParams.get('month') : today.slice(0, 7);
  const projectId = searchParams.get('projectId') ?? '';
  const [showClosed, setShowClosed] = useState(false);
  const [state, setState] = useState({ key: null, tasks: [] });
  const { first, last } = monthRange(month);
  const key = `${month}|${projectId}|${showClosed}`;

  useEffect(() => {
    let active = true;
    loadRange({
      dueAfter: first,
      dueBefore: last,
      ...(showClosed ? { includeClosed: true } : { status: OPEN_STATUSES.join(',') }),
      ...(projectId ? { projectId } : {}),
    })
      .then((tasks) => active && setState({ key, tasks }))
      .catch((error) => {
        if (!active) return;
        setState({ key, tasks: [] });
        toast.error(errorMessage(error), { title: 'No se pudo cargar el calendario' });
      });
    return () => {
      active = false;
    };
  }, [first, last, projectId, showClosed, key, toast]);

  const setParam = (name, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(name, value);
    else next.delete(name);
    setSearchParams(next, { replace: true });
  };

  const loading = state.key !== key;
  const byDay = state.tasks.reduce((map, t) => map.set(t.dueDate, [...(map.get(t.dueDate) ?? []), t]), new Map());
  // Semanas completas de lunes a domingo que cubren el mes.
  const start = mondayOf(first);
  const end = addDays(mondayOf(last), 6);
  const days = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  const agendaDays = [...byDay.keys()].sort();

  const taskLink = (t) => (
    <Link
      key={t.id}
      to={`/tasks/${t.id}`}
      className={`tsk-cal__task tsk-cal__task--${t.priority}${t.isOverdue ? ' tsk-cal__task--overdue' : ''}${['done', 'cancelled'].includes(t.status) ? ' tsk-cal__task--closed' : ''}`}
      title={`${t.title} · ${t.project?.code} · ${TASK_STATUSES[t.status].label} · prioridad ${TASK_PRIORITIES[t.priority].label.toLowerCase()}`}
    >
      {t.title}
    </Link>
  );

  return (
    <>
      <div className="tsk-toolbar">
        <div className="tsk-cal__nav">
          <Button variant="ghost" size="sm" iconOnly icon={ChevronLeft} aria-label="Mes anterior" onClick={() => setParam('month', shiftMonth(month, -1))} />
          <h3 className="tsk-cal__month">
            {MONTHS[Number(month.slice(5)) - 1]} {month.slice(0, 4)}
          </h3>
          <Button variant="ghost" size="sm" iconOnly icon={ChevronRight} aria-label="Mes siguiente" onClick={() => setParam('month', shiftMonth(month, 1))} />
          <Button variant="ghost" size="sm" onClick={() => setParam('month', '')} disabled={month === today.slice(0, 7)}>
            Hoy
          </Button>
          {can('calendar.read') && (
            <Link to={`/calendar?month=${month}`} className="tsk-cal__full">
              Calendario completo <ArrowRight aria-hidden="true" />
            </Link>
          )}
        </div>
        <div className="tsk-board__controls">
          <Select
            aria-label="Proyecto"
            options={[{ value: '', label: 'Todos los proyectos' }, ...(lookups?.projects ?? []).map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))]}
            value={projectId}
            onChange={(event) => setParam('projectId', event.target.value)}
          />
          <label className="tsk-board__toggle">
            <Switch checked={showClosed} onChange={setShowClosed} label="Mostrar completadas y canceladas" />
            <span>Cerradas</span>
          </label>
        </div>
      </div>

      <Card flush>
        {/* Escritorio: cuadrícula del mes. */}
        <div className="tsk-cal" aria-busy={loading}>
          {WEEKDAYS.map((d) => (
            <div key={d} className="tsk-cal__weekday">
              {d}
            </div>
          ))}
          {days.map((day) => {
            const tasks = byDay.get(day) ?? [];
            const outside = day.slice(0, 7) !== month;
            return (
              <div key={day} className={`tsk-cal__day${outside ? ' tsk-cal__day--outside' : ''}${day === today ? ' tsk-cal__day--today' : ''}`}>
                <span className="tsk-cal__date">{Number(day.slice(8))}</span>
                {!outside && !loading && (
                  <div className="tsk-cal__tasks">
                    {tasks.slice(0, MAX_PER_DAY).map(taskLink)}
                    {tasks.length > MAX_PER_DAY && (
                      <span className="tsk-cal__more" title={tasks.slice(MAX_PER_DAY).map((t) => t.title).join('\n')}>
                        +{tasks.length - MAX_PER_DAY} más
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Celular: agenda de los días con tareas. */}
        <div className="tsk-agenda">
          {loading ? (
            <Skeleton height="120px" radius="10px" />
          ) : agendaDays.length === 0 ? (
            <EmptyState icon={CalendarDays} title="Sin fechas límite este mes" description={showClosed ? undefined : 'Solo se muestran las tareas abiertas.'} />
          ) : (
            agendaDays.map((day) => (
              <section key={day} className={`tsk-agenda__day${day === today ? ' tsk-agenda__day--today' : ''}`}>
                <h4 className="tsk-agenda__date">{formatDateOnly(day)}</h4>
                <div className="tsk-cal__tasks">{byDay.get(day).map(taskLink)}</div>
              </section>
            ))
          )}
        </div>
      </Card>

      {!loading && state.tasks.length === 0 && (
        <p className="tsk-board__hint tsk-cal__empty-note">No hay tareas con fecha límite en {MONTHS[Number(month.slice(5)) - 1]}{showClosed ? '' : ' (abiertas)'}.</p>
      )}
    </>
  );
}
