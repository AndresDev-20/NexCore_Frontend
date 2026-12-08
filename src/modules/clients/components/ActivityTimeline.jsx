import { Briefcase, CalendarClock, CheckCircle2, NotebookPen, Plus, Trash2, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { deleteActivity, listActivities } from '../../../api/activities.api';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDateTime } from '../../../utils/format';
import { ACTIVITY_ICONS, ACTIVITY_STATUSES, activityTypeLabel } from '../client-labels';
import { ActivityFormModal } from './ActivityFormModal';
import { CompleteActivityModal } from './CompleteActivityModal';

const HISTORY_PAGE = 10;

/**
 * Seguimientos pendientes (lo más próximo primero) e historial (lo más reciente
 * primero) de un cliente.
 */
export function ActivityTimeline({ client, contacts, canCreate, canEdit, refreshKey, onChanged }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState({ rows: [], loading: true });
  const [history, setHistory] = useState({ rows: [], total: 0, loading: true });
  const [historyLimit, setHistoryLimit] = useState(HISTORY_PAGE);
  const [formState, setFormState] = useState(null);
  const [completing, setCompleting] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let active = true;
    listActivities({ clientId: client.id, status: 'open', limit: 100 })
      .then(({ rows }) => active && setOpen({ rows, loading: false }))
      .catch(() => active && setOpen({ rows: [], loading: false }));
    return () => {
      active = false;
    };
  }, [client.id, refreshKey]);

  useEffect(() => {
    let active = true;
    listActivities({ clientId: client.id, status: 'done', limit: historyLimit })
      .then(({ rows, meta }) => active && setHistory({ rows, total: meta.total, loading: false }))
      .catch(() => active && setHistory({ rows: [], total: 0, loading: false }));
    return () => {
      active = false;
    };
  }, [client.id, refreshKey, historyLimit]);

  const confirmDelete = async () => {
    try {
      await deleteActivity(deleteTarget.id);
      toast.success('Se eliminó la actividad.');
      setDeleteTarget(null);
      onChanged();
    } catch (error) {
      setDeleteTarget(null);
      toast.error(errorMessage(error), { title: 'No se pudo eliminar la actividad' });
    }
  };

  const renderItem = (activity, index) => {
    const Icon = ACTIVITY_ICONS[activity.type] ?? NotebookPen;
    const status = ACTIVITY_STATUSES[activity.status];
    const when = activity.completedAt ?? activity.scheduledAt;
    return (
      <li key={activity.id} className={`timeline-item timeline-item--${activity.status}`} style={{ '--i': index }}>
        <span className="timeline-item__icon" aria-hidden="true">
          <Icon />
        </span>
        <div className="timeline-item__body">
          <div className="timeline-item__head">
            <p className="timeline-item__subject">{activity.subject}</p>
            {activity.status !== 'done' && <Badge tone={status.tone}>{status.label}</Badge>}
          </div>
          <p className="timeline-item__meta">
            <span>{activityTypeLabel(activity.type)}</span>
            <span>
              {activity.status === 'done' ? '' : 'Para el '}
              {formatDateTime(when)}
            </span>
            {activity.assignedTo && activity.status !== 'done' && (
              <span>{activity.assignedTo.id === me.id ? 'Tú' : activity.assignedTo.fullName}</span>
            )}
            {activity.status === 'done' && activity.createdBy && (
              <span>Por {activity.createdBy.id === me.id ? 'ti' : activity.createdBy.fullName}</span>
            )}
          </p>
          {(activity.contact || activity.opportunity) && (
            <p className="timeline-item__chips">
              {activity.contact && (
                <span className="timeline-item__chip">
                  <UserRound aria-hidden="true" />
                  {activity.contact.fullName}
                </span>
              )}
              {activity.opportunity && (
                <span className="timeline-item__chip">
                  <Briefcase aria-hidden="true" />
                  {activity.opportunity.title}
                </span>
              )}
            </p>
          )}
          {activity.details && <p className="timeline-item__text">{activity.details}</p>}
          {activity.outcome && (
            <p className="timeline-item__outcome">
              <CheckCircle2 aria-hidden="true" />
              {activity.outcome}
            </p>
          )}
        </div>
        {canEdit && (
          <div className="timeline-item__actions">
            {activity.status !== 'done' && (
              <Button variant="secondary" size="sm" icon={CheckCircle2} onClick={() => setCompleting(activity)}>
                Completar
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              icon={Trash2}
              iconOnly
              title="Eliminar"
              aria-label={`Eliminar "${activity.subject}"`}
              onClick={() => setDeleteTarget(activity)}
            />
          </div>
        )}
      </li>
    );
  };

  const openForm = (mode) => setFormState({ client, contacts, mode });

  return (
    <Card
      title="Seguimiento"
      subtitle="Llamadas, reuniones, correos, mensajes y notas con este cliente."
      actions={
        canCreate && (
          <div className="timeline-actions">
            <Button size="sm" variant="secondary" icon={CalendarClock} onClick={() => openForm('schedule')}>
              Programar
            </Button>
            <Button size="sm" icon={Plus} onClick={() => openForm('log')}>
              Registrar
            </Button>
          </div>
        )
      }
    >
      <section className="timeline-group" aria-label="Seguimientos pendientes">
        <h4 className="timeline-group__title">
          Pendientes {open.rows.length > 0 && <span className="timeline-group__count">{open.rows.length}</span>}
        </h4>
        {open.loading ? (
          <Skeleton height="64px" radius="10px" />
        ) : open.rows.length === 0 ? (
          <p className="timeline-group__empty">No hay seguimientos pendientes.</p>
        ) : (
          <ul className="timeline">{open.rows.map(renderItem)}</ul>
        )}
      </section>

      <section className="timeline-group" aria-label="Historial">
        <h4 className="timeline-group__title">Historial</h4>
        {history.loading ? (
          <Skeleton height="64px" radius="10px" />
        ) : history.rows.length === 0 ? (
          <EmptyState icon={NotebookPen} title="Sin actividades registradas" description="Registra llamadas, reuniones y notas para no perder el hilo con el cliente." />
        ) : (
          <>
            <ul className="timeline">{history.rows.map(renderItem)}</ul>
            {history.total > history.rows.length && (
              <Button variant="ghost" size="sm" className="timeline-group__more" onClick={() => setHistoryLimit((l) => l + HISTORY_PAGE)}>
                Ver más ({history.total - history.rows.length})
              </Button>
            )}
          </>
        )}
      </section>

      <ActivityFormModal
        state={formState}
        onClose={() => setFormState(null)}
        onSaved={() => {
          setFormState(null);
          onChanged();
        }}
      />
      <CompleteActivityModal
        activity={completing}
        onClose={() => setCompleting(null)}
        onSaved={() => {
          setCompleting(null);
          onChanged();
        }}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="¿Eliminar la actividad?"
        message={deleteTarget ? `Se eliminará "${deleteTarget.subject}". Queda constancia en la auditoría.` : ''}
        confirmLabel="Eliminar"
        tone="danger"
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </Card>
  );
}
