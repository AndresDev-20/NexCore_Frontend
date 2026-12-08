import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { createTask, deleteTask, moveTask, updateTask } from '../../../api/tasks.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { applyServerErrors } from '../../../utils/forms';
import { TASK_STATUSES, hoursInputText, hoursText, parseHoursInput, priorityOptions, statusOptions, teamOf } from '../task-labels';

const FIELDS = ['projectId', 'title', 'description', 'status', 'priority', 'assigneeEmployeeId', 'dueDate', 'estimatedHours'];
const EDITABLE = ['title', 'description', 'priority', 'assigneeEmployeeId', 'dueDate', 'estimatedHours'];

/**
 * Crear o editar una tarea. Editar exige tasks.update; eliminar, tasks.delete.
 * state: { mode: 'create', projectId? } | { mode: 'edit', task }
 */
export function TaskFormModal({ state, lookups, onClose, onSaved }) {
  const editing = state?.mode === 'edit';
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      size="lg"
      title={editing ? 'Editar tarea' : 'Nueva tarea'}
      description={editing ? `${state.task.project?.code} · ${state.task.project?.name}` : 'Toda tarea pertenece a un proyecto; el responsable es alguien de su equipo.'}
    >
      {state && lookups && <TaskForm key={state.task?.id ?? 'new'} state={state} lookups={lookups} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function TaskForm({ state, lookups, onCancel, onSaved }) {
  const { can } = useAuth();
  const toast = useToast();
  const task = state.task;
  const editing = Boolean(task);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm({
    defaultValues: {
      projectId: task?.project?.id ?? state.projectId ?? '',
      title: task?.title ?? '',
      description: task?.description ?? '',
      status: task?.status ?? 'pending',
      priority: task?.priority ?? 'medium',
      assigneeEmployeeId: task?.assignee?.id ?? '',
      dueDate: task?.dueDate ?? '',
      estimatedHours: hoursInputText(task?.estimatedHours),
    },
  });

  const [projectId, estimatedHours, status] = useWatch({ control, name: ['projectId', 'estimatedHours', 'status'] });
  const team = teamOf(lookups, projectId);
  const assigneeOptions = team.map((e) => ({ value: e.id, label: e.fullName }));
  if (task?.assignee && !assigneeOptions.some((o) => o.value === task.assignee.id)) {
    assigneeOptions.push({ value: task.assignee.id, label: `${task.assignee.fullName} (ya no está en el equipo)` });
  }
  const projectOptions = lookups.projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }));
  const parsedEstimate = parseHoursInput(estimatedHours);

  const onSubmit = async (values) => {
    const payload = {
      projectId: values.projectId,
      title: values.title.trim(),
      description: values.description.trim() || null,
      status: values.status,
      priority: values.priority,
      assigneeEmployeeId: values.assigneeEmployeeId || null,
      dueDate: values.dueDate || null,
      estimatedHours: parseHoursInput(values.estimatedHours) || null,
    };
    try {
      if (editing) {
        const changed = EDITABLE.filter((f) => dirtyFields[f]);
        let saved = task;
        if (changed.length) saved = await updateTask(task.id, Object.fromEntries(changed.map((f) => [f, payload[f]])));
        // El estado se cambia con "mover" (queda al final de su nueva columna).
        if (dirtyFields.status && values.status !== task.status) saved = await moveTask(task.id, { status: values.status });
        toast.success(`"${saved.title}" se actualizó.`);
        onSaved(saved);
      } else {
        const body = Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== null && v !== ''));
        const created = await createTask(body);
        toast.success(`La tarea "${created.title}" quedó creada.`);
        onSaved(created);
      }
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      toast.error(errorMessage(error), { title: 'No se pudo guardar la tarea' });
    }
  };

  const remove = async () => {
    try {
      await deleteTask(task.id);
      toast.success(`La tarea "${task.title}" se eliminó.`);
      setConfirmDelete(false);
      onSaved(null);
    } catch (error) {
      setConfirmDelete(false);
      toast.error(errorMessage(error), { title: 'No se pudo eliminar la tarea' });
    }
  };

  return (
    <>
      <form className="tsk-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        {editing && task.loggedMinutes > 0 && (
          <Alert tone="info" title={`${hoursText(task.loggedHours)} registradas`}>
            Esta tarea ya tiene horas: no se puede eliminar, pero sí cancelar.
          </Alert>
        )}

        <div className="tsk-form__grid">
          {!editing && (
            <Select
              label="Proyecto"
              required
              placeholder="Elige el proyecto"
              options={projectOptions}
              className="tsk-form__full"
              error={errors.projectId?.message}
              {...register('projectId', {
                required: 'Elige el proyecto',
                onChange: () => setValue('assigneeEmployeeId', '', { shouldDirty: true }),
              })}
            />
          )}
          <Input
            label="Título"
            required
            data-autofocus
            placeholder="Diseñar la pantalla de inicio"
            className="tsk-form__full"
            error={errors.title?.message}
            {...register('title', { validate: (v) => (v.trim().length >= 3 && v.trim().length <= 200) || 'El título debe tener entre 3 y 200 caracteres' })}
          />
          <Select
            label="Estado"
            options={statusOptions}
            hint={editing ? undefined : 'Normalmente empieza como pendiente.'}
            error={errors.status?.message}
            {...register('status')}
          />
          <Select label="Prioridad" options={priorityOptions} error={errors.priority?.message} {...register('priority')} />
          <Select
            label="Responsable"
            placeholder={projectId ? 'Sin asignar' : 'Elige primero el proyecto'}
            options={assigneeOptions}
            disabled={!projectId}
            hint={projectId && team.length === 0 ? 'El proyecto aún no tiene equipo activo.' : undefined}
            error={errors.assigneeEmployeeId?.message}
            {...register('assigneeEmployeeId')}
          />
          <Input label="Fecha límite" type="date" error={errors.dueDate?.message} {...register('dueDate')} />
          <Input
            label="Horas estimadas"
            inputMode="decimal"
            placeholder="4 o 1:30"
            suffix="h"
            hint={parsedEstimate && String(estimatedHours).includes(':') && !errors.estimatedHours ? `Equivale a ${hoursText(parsedEstimate)}` : 'Acepta 1,5 o 1:30.'}
            error={errors.estimatedHours?.message}
            {...register('estimatedHours', {
              validate: (v) => {
                const parsed = parseHoursInput(v);
                if (parsed === '') return true;
                if (parsed === null) return 'Escribe las horas como 1,5 o 1:30 (máximo 9999)';
                return /[1-9]/.test(parsed) || 'Las horas estimadas deben ser mayores que cero';
              },
            })}
          />
        </div>

        <Textarea
          label="Descripción"
          rows={4}
          placeholder="Qué hay que hacer y cómo se sabe que está terminada."
          error={errors.description?.message}
          {...register('description', { maxLength: { value: 5000, message: 'Máximo 5000 caracteres' } })}
        />

        {editing && status !== task.status && (
          <p className="tsk-form__note">
            Pasará a <strong>{TASK_STATUSES[status]?.label}</strong> y quedará al final de esa columna del tablero.
          </p>
        )}

        <div className="tsk-form__actions">
          {editing && can('tasks.delete') && !(task.loggedMinutes > 0) && (
            <Button variant="ghost" icon={Trash2} className="tsk-form__delete" onClick={() => setConfirmDelete(true)} disabled={isSubmitting}>
              Eliminar
            </Button>
          )}
          <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" loading={isSubmitting} disabled={editing && !isDirty}>
            {editing ? 'Guardar cambios' : 'Crear tarea'}
          </Button>
        </div>
      </form>

      {editing && (
        <ConfirmDialog
          open={confirmDelete}
          title="Eliminar tarea"
          message={`Se eliminará "${task.title}" con sus comentarios. Esta acción no se puede deshacer.`}
          confirmLabel="Eliminar"
          tone="danger"
          onConfirm={remove}
          onClose={() => setConfirmDelete(false)}
        />
      )}
    </>
  );
}
