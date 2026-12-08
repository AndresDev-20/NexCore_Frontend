import { CalendarDays, Check, Flag, Pencil, Plus, RotateCcw, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { changeMilestoneStatus, createProjectMilestone, listProjectMilestones, updateProjectMilestone } from '../../../api/projects.api';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Input } from '../../../components/Form/Input';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly } from '../../../utils/format';
import { MILESTONE_STATUSES } from '../project-labels';

/** Entregas planificadas del proyecto, por fecha estimada. */
export function ProjectMilestones({ project, canEdit, refreshKey, onChanged }) {
  const toast = useToast();
  const [state, setState] = useState({ rows: [], loading: true });
  const [form, setForm] = useState(null);
  const [delivering, setDelivering] = useState(null);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let active = true;
    listProjectMilestones(project.id)
      .then((rows) => active && setState({ rows, loading: false }))
      .catch(() => active && setState({ rows: [], loading: false }));
    return () => {
      active = false;
    };
  }, [project.id, refreshKey]);

  const setStatus = async (milestone, status) => {
    setBusyId(milestone.id);
    try {
      await changeMilestoneStatus(milestone.id, { status });
      toast.success(status === 'cancelled' ? `Se canceló "${milestone.title}".` : `"${milestone.title}" volvió a pendiente.`);
      onChanged();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo cambiar la entrega' });
    } finally {
      setBusyId(null);
    }
  };

  const pending = state.rows.filter((m) => m.status === 'pending');
  const late = pending.filter((m) => m.isLate).length;

  return (
    <Card
      title="Entregas"
      subtitle={state.loading ? undefined : `${pending.length} pendientes${late ? ` · ${late} atrasada${late === 1 ? '' : 's'}` : ''}`}
      actions={
        canEdit && (
          <Button size="sm" variant="secondary" icon={Plus} onClick={() => setForm({})}>
            Programar
          </Button>
        )
      }
    >
      {state.loading ? (
        <Skeleton height="64px" radius="10px" />
      ) : state.rows.length === 0 ? (
        <EmptyState icon={Flag} title="Sin entregas programadas" description="Divide el proyecto en entregas con fecha para seguir su avance." />
      ) : (
        <ol className="milestones">
          {state.rows.map((milestone, index) => {
            const tone = milestone.status === 'pending' ? (milestone.isLate ? 'late' : 'pending') : milestone.status;
            return (
              <li key={milestone.id} className={`milestone milestone--${tone}`} style={{ '--i': index }}>
                <span className="milestone__marker" aria-hidden="true">
                  {milestone.status === 'delivered' ? <Check /> : milestone.status === 'cancelled' ? <X /> : <Flag />}
                </span>
                <div className="milestone__body">
                  <p className="milestone__title">
                    {milestone.title}
                    <span className={`milestone__state milestone__state--${tone}`}>
                      {tone === 'late' ? 'Atrasada' : MILESTONE_STATUSES[milestone.status].label}
                    </span>
                  </p>
                  <p className="milestone__meta">
                    <CalendarDays aria-hidden="true" /> Estimada {formatDateOnly(milestone.dueDate)}
                    {milestone.deliveredAt && <span>· Entregada {formatDateOnly(milestone.deliveredAt)}</span>}
                    {milestone.daysLate > 0 && <span className="milestone__delay">· {milestone.daysLate} días tarde</span>}
                  </p>
                  {milestone.description && <p className="milestone__text">{milestone.description}</p>}
                </div>
                {canEdit && (
                  <div className="milestone__actions">
                    {milestone.status === 'pending' ? (
                      <>
                        <Button size="sm" variant="secondary" icon={Check} onClick={() => setDelivering(milestone)}>
                          Entregar
                        </Button>
                        <Button size="sm" variant="ghost" icon={Pencil} iconOnly title="Editar" aria-label={`Editar ${milestone.title}`} onClick={() => setForm({ milestone })} />
                        <Button size="sm" variant="ghost" icon={X} iconOnly title="Cancelar entrega" aria-label={`Cancelar ${milestone.title}`} loading={busyId === milestone.id} onClick={() => setStatus(milestone, 'cancelled')} />
                      </>
                    ) : (
                      <Button size="sm" variant="ghost" icon={RotateCcw} loading={busyId === milestone.id} onClick={() => setStatus(milestone, 'pending')}>
                        Reabrir
                      </Button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <Modal open={Boolean(form)} onClose={() => setForm(null)} size="sm" title={form?.milestone ? 'Editar entrega' : 'Programar entrega'}>
        {form && (
          <MilestoneForm
            key={form.milestone?.id ?? 'new'}
            project={project}
            milestone={form.milestone}
            onCancel={() => setForm(null)}
            onSaved={() => {
              setForm(null);
              onChanged();
            }}
          />
        )}
      </Modal>

      <Modal open={Boolean(delivering)} onClose={() => setDelivering(null)} size="sm" title="Marcar como entregada" description={delivering?.title}>
        {delivering && (
          <DeliverForm
            key={delivering.id}
            milestone={delivering}
            onCancel={() => setDelivering(null)}
            onSaved={() => {
              setDelivering(null);
              onChanged();
            }}
          />
        )}
      </Modal>
    </Card>
  );
}

function MilestoneForm({ project, milestone, onCancel, onSaved }) {
  const toast = useToast();
  const [title, setTitle] = useState(milestone?.title ?? '');
  const [dueDate, setDueDate] = useState(milestone?.dueDate ?? project.estimatedDeliveryDate ?? '');
  const [description, setDescription] = useState(milestone?.description ?? '');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const next = {};
    if (title.trim().length < 3) next.title = 'Mínimo 3 caracteres';
    if (!dueDate) next.dueDate = 'Indica la fecha estimada';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const data = { title: title.trim(), dueDate, description: description.trim() || null };
      if (milestone) await updateProjectMilestone(milestone.id, data);
      else await createProjectMilestone(project.id, data);
      toast.success(milestone ? 'Se actualizó la entrega.' : 'Entrega programada.');
      onSaved();
    } catch (error) {
      setBusy(false);
      const field = error.details?.[0]?.field;
      if (field) return setErrors({ [field]: error.details[0].message });
      toast.error(errorMessage(error), { title: 'No se pudo guardar la entrega' });
    }
  };

  return (
    <form className="project-form" onSubmit={submit} noValidate>
      <Input label="Entrega" required data-autofocus placeholder="Ej.: Módulo de facturación en pruebas" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} />
      <Input label="Fecha estimada" type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} error={errors.dueDate} />
      <Textarea label="Qué incluye" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} error={errors.description} />
      <div className="project-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" loading={busy}>
          {milestone ? 'Guardar' : 'Programar'}
        </Button>
      </div>
    </form>
  );
}

function DeliverForm({ milestone, onCancel, onSaved }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const today = todayIn(me.company?.timezone);
  const [deliveredAt, setDeliveredAt] = useState(today);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!deliveredAt || deliveredAt > today) return setError('No puede ser una fecha futura');
    setBusy(true);
    try {
      await changeMilestoneStatus(milestone.id, { status: 'delivered', deliveredAt });
      toast.success(`"${milestone.title}" se entregó.`);
      onSaved();
    } catch (err) {
      setBusy(false);
      toast.error(errorMessage(err), { title: 'No se pudo registrar la entrega' });
    }
  };

  return (
    <form className="project-form" onSubmit={submit} noValidate>
      <Input
        label="Fecha de entrega"
        type="date"
        max={today}
        data-autofocus
        value={deliveredAt}
        onChange={(e) => {
          setDeliveredAt(e.target.value);
          setError(null);
        }}
        hint={deliveredAt > milestone.dueDate ? 'Después de la fecha estimada: quedará con días de retraso.' : undefined}
        error={error ?? undefined}
      />
      <div className="project-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" icon={Check} loading={busy}>
          Entregar
        </Button>
      </div>
    </form>
  );
}
