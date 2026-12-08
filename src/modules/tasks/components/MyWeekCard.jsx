import { ChevronLeft, ChevronRight, Clock, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteTimeEntry, getTimeSummary, listTimeEntries } from '../../../api/tasks.api';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useToast } from '../../../hooks/useToast';
import { addDays, mondayOf } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly } from '../../../utils/format';
import { durationText, minutesHoursText } from '../task-labels';
import { TimeEntryFormModal } from './TimeEntryFormModal';

const DAY_NAMES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

/**
 * «Mis horas»: la semana del usuario día por día (frente al tope de 24 h) y sus
 * registros, con registrar, editar y eliminar (tasks.update).
 */
export function MyWeekCard({ lookups, today, canLog, version, onChanged }) {
  const toast = useToast();
  const [monday, setMonday] = useState(() => mondayOf(today));
  const sunday = addDays(monday, 6);
  const [state, setState] = useState({ key: null, days: {}, entries: [], total: 0 });
  const [form, setForm] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const key = `${monday}|${version}`;

  useEffect(() => {
    let active = true;
    Promise.all([
      getTimeSummary({ mine: true, groupBy: 'day', dateFrom: monday, dateTo: sunday }),
      listTimeEntries({ mine: true, dateFrom: monday, dateTo: sunday, limit: 100 }),
    ])
      .then(([summary, entries]) => {
        if (!active) return;
        setState({ key, days: Object.fromEntries(summary.items.map((d) => [d.id, d.minutes])), entries: entries.rows, total: summary.totals.minutes });
      })
      .catch((error) => {
        if (!active) return;
        setState({ key, days: {}, entries: [], total: 0 });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar tus horas' });
      });
    return () => {
      active = false;
    };
  }, [monday, sunday, key, toast]);

  const remove = async () => {
    try {
      await deleteTimeEntry(toDelete.id);
      toast.success('El registro de horas se eliminó.');
      onChanged();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo eliminar el registro' });
    } finally {
      setToDelete(null);
    }
  };

  const loading = state.key !== key;
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const busiest = Math.max(480, ...days.map((d) => state.days[d] ?? 0)); // escala: al menos 8 h
  const isCurrentWeek = monday === mondayOf(today);

  return (
    <Card
      title="Mis horas"
      subtitle={`Semana del ${formatDateOnly(monday)} al ${formatDateOnly(sunday)}`}
      actions={
        <div className="tsk-week__nav">
          <Button variant="ghost" size="sm" iconOnly icon={ChevronLeft} aria-label="Semana anterior" onClick={() => setMonday((m) => addDays(m, -7))} />
          <Button variant="ghost" size="sm" onClick={() => setMonday(mondayOf(today))} disabled={isCurrentWeek}>
            Esta semana
          </Button>
          <Button variant="ghost" size="sm" iconOnly icon={ChevronRight} aria-label="Semana siguiente" onClick={() => setMonday((m) => addDays(m, 7))} disabled={isCurrentWeek} />
          {canLog && (
            <Button size="sm" icon={Plus} onClick={() => setForm({ mode: 'create' })} disabled={!lookups}>
              Registrar
            </Button>
          )}
        </div>
      }
    >
      <div className="tsk-week">
        <ol className="tsk-week__days" aria-label="Horas por día">
          {days.map((day, i) => {
            const minutes = state.days[day] ?? 0;
            const future = day > today;
            return (
              <li key={day} className={`tsk-week__day${day === today ? ' tsk-week__day--today' : ''}${future ? ' tsk-week__day--future' : ''}`}>
                <span className="tsk-week__name">{DAY_NAMES[i]}</span>
                <span className="tsk-week__date">{Number(day.slice(8))}</span>
                <span className="tsk-week__bar" aria-hidden="true">
                  <span style={{ height: `${Math.round((minutes / busiest) * 100)}%` }} />
                </span>
                <span className="tsk-week__value tabular-nums">{loading ? '…' : minutes ? minutesHoursText(minutes) : '—'}</span>
              </li>
            );
          })}
        </ol>
        <p className="tsk-week__total">
          Total de la semana: <strong className="tabular-nums">{loading ? '…' : minutesHoursText(state.total)}</strong>
        </p>

        {loading ? (
          <Skeleton height="64px" radius="10px" />
        ) : state.entries.length === 0 ? (
          <p className="tsk-hours__empty">
            <Clock aria-hidden="true" /> No tienes horas registradas en esta semana.
          </p>
        ) : (
          <ul className="tsk-hours__list">
            {state.entries.map((e) => (
              <li key={e.id} className="tsk-entry">
                <div className="tsk-entry__main">
                  <span className="tsk-entry__who">
                    <span className="tabular-nums">{formatDateOnly(e.workDate)}</span> · <span className="tsk-code">{e.project?.code}</span>{' '}
                    {e.task ? <Link to={`/tasks/${e.task.id}`}>{e.task.title}</Link> : <span>{e.project?.name}</span>}
                  </span>
                  {e.description && <span className="tsk-entry__desc">{e.description}</span>}
                </div>
                <div className="tsk-entry__side">
                  <span className="tsk-entry__duration tabular-nums">{durationText(e.minutes)}</span>
                  {e.billable && <Badge tone="primary">Facturable</Badge>}
                </div>
                {canLog && (
                  <div className="tsk-entry__actions">
                    <Button variant="ghost" size="sm" iconOnly icon={Pencil} aria-label="Editar horas" title="Editar" onClick={() => setForm({ mode: 'edit', entry: e })} />
                    <Button variant="ghost" size="sm" iconOnly icon={Trash2} aria-label="Eliminar horas" title="Eliminar" onClick={() => setToDelete(e)} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <TimeEntryFormModal
        state={form}
        lookups={lookups}
        onClose={() => setForm(null)}
        onSaved={() => {
          setForm(null);
          onChanged();
        }}
      />
      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Eliminar horas"
        message={toDelete ? `Se eliminarán ${durationText(toDelete.minutes)} del ${formatDateOnly(toDelete.workDate)}. Queda constancia en la auditoría.` : ''}
        confirmLabel="Eliminar"
        tone="danger"
        onConfirm={remove}
        onClose={() => setToDelete(null)}
      />
    </Card>
  );
}
