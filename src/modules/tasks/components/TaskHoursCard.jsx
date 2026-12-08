import { Clock, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { deleteTimeEntry, listTimeEntries } from '../../../api/tasks.api';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { durationText, hoursText } from '../task-labels';
import { TimeEntryFormModal } from './TimeEntryFormModal';

/**
 * Horas de la tarea: registradas frente a estimadas y el detalle. Registrar,
 * editar y eliminar exigen tasks.update y, para horas de otros, ser responsable
 * del proyecto o tener projects.update. El costo solo aparece con team.costs.
 */
export function TaskHoursCard({ task, lookups, baseCurrency, onChanged }) {
  const { can } = useAuth();
  const toast = useToast();
  const canLog = can('tasks.update') && Boolean(lookups);
  const project = lookups?.projects.find((p) => p.id === task.project?.id);
  const canActFor = (entry) => canLog && Boolean(project) && (entry.employee?.id === lookups.myEmployeeId || project.canLogForOthers);

  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ key: null, rows: [], total: 0 });
  const [form, setForm] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const key = `${task.id}|${version}`;

  useEffect(() => {
    let active = true;
    listTimeEntries({ taskId: task.id, limit: 100 })
      .then(({ rows, meta }) => active && setState({ key, rows, total: meta?.total ?? rows.length }))
      .catch((error) => {
        if (!active) return;
        setState({ key, rows: [], total: 0 });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar las horas' });
      });
    return () => {
      active = false;
    };
  }, [task.id, key, toast]);

  const changed = () => {
    setVersion((v) => v + 1);
    onChanged?.();
  };

  const remove = async () => {
    try {
      await deleteTimeEntry(toDelete.id);
      toast.success('El registro de horas se eliminó.');
      changed();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo eliminar el registro' });
    } finally {
      setToDelete(null);
    }
  };

  const loading = state.key !== key;
  // Barra solo visual (horas, no dinero): proporción registrada sobre lo estimado.
  const ratio = task.estimatedHours ? Math.min(100, Math.round((task.loggedMinutes / (Number(task.estimatedHours) * 60)) * 100)) : null;
  const archived = !project;

  return (
    <Card
      title="Horas"
      actions={
        canLog && !archived ? (
          <Button size="sm" icon={Plus} onClick={() => setForm({ mode: 'create', task })}>
            Registrar
          </Button>
        ) : undefined
      }
    >
      <div className="tsk-hours">
        <div className="tsk-hours__summary">
          <div>
            <span className="tsk-hours__label">Registradas</span>
            <strong className="tabular-nums">{hoursText(task.loggedHours)}</strong>
          </div>
          <div>
            <span className="tsk-hours__label">Estimadas</span>
            <strong className="tabular-nums">{task.estimatedHours ? hoursText(task.estimatedHours) : '—'}</strong>
          </div>
          {task.overEstimate && <Badge tone="warning">Supera lo estimado</Badge>}
        </div>
        {ratio !== null && (
          <div className={`tsk-hours__bar${task.overEstimate ? ' tsk-hours__bar--over' : ''}`} role="img" aria-label={`${ratio} % de lo estimado`}>
            <span style={{ width: `${ratio}%` }} />
          </div>
        )}

        {loading ? (
          <Skeleton height="64px" radius="10px" />
        ) : state.rows.length === 0 ? (
          <p className="tsk-hours__empty">
            <Clock aria-hidden="true" /> Aún no hay horas registradas en esta tarea.
          </p>
        ) : (
          <ul className="tsk-hours__list">
            {state.rows.map((e) => (
              <li key={e.id} className="tsk-entry">
                <div className="tsk-entry__main">
                  <span className="tsk-entry__who">
                    <strong>{e.employee?.fullName}</strong> · <span className="tabular-nums">{formatDateOnly(e.workDate)}</span>
                  </span>
                  {e.description && <span className="tsk-entry__desc">{e.description}</span>}
                </div>
                <div className="tsk-entry__side">
                  <span className="tsk-entry__duration tabular-nums">{durationText(e.minutes)}</span>
                  <span className="tsk-entry__badges">
                    {e.billable && <Badge tone="primary">Facturable</Badge>}
                    {e.costAmount !== undefined && (
                      <span className="tsk-entry__cost tabular-nums">{e.costAmount === null ? 'Sin costo por hora' : formatMoney(e.costAmount, baseCurrency)}</span>
                    )}
                  </span>
                </div>
                {canActFor(e) && (
                  <div className="tsk-entry__actions">
                    <Button variant="ghost" size="sm" iconOnly icon={Pencil} aria-label="Editar horas" title="Editar" onClick={() => setForm({ mode: 'edit', entry: e })} />
                    <Button variant="ghost" size="sm" iconOnly icon={Trash2} aria-label="Eliminar horas" title="Eliminar" onClick={() => setToDelete(e)} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {state.total > state.rows.length && <p className="tsk-hours__empty">Se muestran los {state.rows.length} registros más recientes de {state.total}.</p>}
        {archived && canLog && <p className="tsk-hours__empty">El proyecto está archivado: no recibe horas.</p>}
      </div>

      <TimeEntryFormModal
        state={form}
        lookups={lookups}
        onClose={() => setForm(null)}
        onSaved={() => {
          setForm(null);
          changed();
        }}
      />
      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Eliminar horas"
        message={toDelete ? `Se eliminarán ${durationText(toDelete.minutes)} de ${toDelete.employee?.fullName} del ${formatDateOnly(toDelete.workDate)}. Queda constancia en la auditoría.` : ''}
        confirmLabel="Eliminar"
        tone="danger"
        onConfirm={remove}
        onClose={() => setToDelete(null)}
      />
    </Card>
  );
}
