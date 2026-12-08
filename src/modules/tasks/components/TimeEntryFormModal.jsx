import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { createTimeEntry, listTasks, updateTimeEntry } from '../../../api/tasks.api';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { Switch } from '../../../components/Switch/Switch';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { applyServerErrors } from '../../../utils/forms';
import { durationInputText, durationText, parseDurationMinutes, teamOf } from '../task-labels';

const FIELDS = ['projectId', 'taskId', 'employeeId', 'workDate', 'minutes', 'description', 'billable'];

/**
 * Registrar o editar horas (tasks.update). Cada uno registra las suyas; quien
 * es responsable del proyecto o tiene projects.update (`canLogForOthers` en las
 * listas) elige también de quién son. El colaborador y el costo no cambian al editar.
 * state: { mode: 'create', projectId?, task? } | { mode: 'edit', entry }
 */
export function TimeEntryFormModal({ state, lookups, onClose, onSaved }) {
  const editing = state?.mode === 'edit';
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      title={editing ? 'Editar horas' : 'Registrar horas'}
      description={editing ? `${state.entry.employee?.fullName} · ${state.entry.project?.code}` : state?.task ? state.task.title : 'Tiempo dedicado a un proyecto, opcionalmente a una de sus tareas.'}
    >
      {state && lookups && <TimeEntryForm key={state.entry?.id ?? 'new'} state={state} lookups={lookups} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function TimeEntryForm({ state, lookups, onCancel, onSaved }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const today = todayIn(me.company?.timezone);
  const entry = state.entry;
  const editing = Boolean(entry);
  const fixedTask = state.task ?? null;

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm({
    defaultValues: {
      projectId: entry?.project?.id ?? fixedTask?.project?.id ?? state.projectId ?? '',
      taskId: entry?.task?.id ?? fixedTask?.id ?? '',
      employeeId: entry?.employee?.id ?? lookups.myEmployeeId ?? '',
      workDate: entry?.workDate ?? today,
      duration: durationInputText(entry?.minutes),
      description: entry?.description ?? '',
      billable: entry?.billable ?? false,
    },
  });

  const [projectId, duration] = useWatch({ control, name: ['projectId', 'duration'] });
  const project = lookups.projects.find((p) => p.id === projectId);
  const canLogForOthers = Boolean(project?.canLogForOthers);
  const minutes = parseDurationMinutes(duration);

  // Colaboradores elegibles: con permiso, el equipo del proyecto; si no, solo yo.
  const team = teamOf(lookups, projectId);
  const employeeOptions = (canLogForOthers ? team : team.filter((e) => e.id === lookups.myEmployeeId)).map((e) => ({ value: e.id, label: e.id === lookups.myEmployeeId ? `${e.fullName} (yo)` : e.fullName }));

  // Tareas del proyecto elegido (si la tarea no viene fija).
  const [tasks, setTasks] = useState({ projectId: null, rows: [] });
  useEffect(() => {
    if (fixedTask || editing || !projectId) return undefined;
    let active = true;
    listTasks({ projectId, limit: 100 })
      .then(({ rows }) => active && setTasks({ projectId, rows }))
      .catch(() => active && setTasks({ projectId, rows: [] }));
    return () => {
      active = false;
    };
  }, [projectId, fixedTask, editing]);
  const taskOptions = (tasks.projectId === projectId ? tasks.rows : []).map((t) => ({ value: t.id, label: t.title }));

  const onSubmit = async (values) => {
    const payload = {
      projectId: values.projectId,
      taskId: values.taskId || null,
      employeeId: values.employeeId,
      workDate: values.workDate,
      minutes: parseDurationMinutes(values.duration),
      description: values.description.trim() || null,
      billable: values.billable,
    };
    try {
      if (editing) {
        const map = { workDate: 'workDate', duration: 'minutes', description: 'description', billable: 'billable', taskId: 'taskId' };
        const body = Object.fromEntries(Object.entries(map).filter(([f]) => dirtyFields[f]).map(([, key]) => [key, payload[key]]));
        const saved = await updateTimeEntry(entry.id, body);
        toast.success('Las horas se actualizaron.');
        onSaved(saved);
      } else {
        const body = Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== null && v !== ''));
        const created = await createTimeEntry(body);
        toast.success(`Se registraron ${durationText(created.minutes)} de ${created.employee.fullName}.`);
        onSaved(created);
      }
    } catch (error) {
      if (error?.details?.some((d) => d.field === 'minutes')) {
        setError('duration', { type: 'server', message: error.details.find((d) => d.field === 'minutes').message }, { shouldFocus: true });
        return;
      }
      if (applyServerErrors(error, setError, FIELDS)) return;
      toast.error(errorMessage(error), { title: 'No se pudieron guardar las horas' });
    }
  };

  const noEmployee = !editing && employeeOptions.length === 0;

  return (
    <form className="tsk-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      {!editing && !fixedTask && (
        <Select
          label="Proyecto"
          required
          placeholder="Elige el proyecto"
          options={lookups.projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))}
          error={errors.projectId?.message}
          {...register('projectId', {
            required: 'Elige el proyecto',
            onChange: () => {
              setValue('taskId', '');
              setValue('employeeId', lookups.myEmployeeId ?? '');
            },
          })}
        />
      )}

      <div className="tsk-form__grid">
        {!editing && (
          <Select
            label="Colaborador"
            required
            placeholder={projectId ? 'Elige de quién son las horas' : 'Elige primero el proyecto'}
            options={employeeOptions}
            disabled={!projectId}
            hint={projectId && !canLogForOthers ? 'Registras tus propias horas.' : undefined}
            error={errors.employeeId?.message ?? (projectId && noEmployee ? 'No estás en el equipo de este proyecto: no puedes registrar horas aquí.' : undefined)}
            {...register('employeeId', { required: 'Elige de quién son las horas' })}
          />
        )}
        {!fixedTask && !editing && (
          <Select
            label="Tarea"
            placeholder="Sin tarea"
            options={taskOptions}
            disabled={!projectId}
            error={errors.taskId?.message}
            {...register('taskId')}
          />
        )}
        <Input
          label="Fecha"
          type="date"
          required
          max={today}
          error={errors.workDate?.message}
          {...register('workDate', { required: 'Indica la fecha', validate: (v) => v <= today || 'No se registran horas de días futuros' })}
        />
        <Input
          label="Duración"
          required
          data-autofocus
          inputMode="decimal"
          placeholder="1:30 o 1,5"
          suffix="h"
          hint={typeof minutes === 'number' && minutes > 0 && !errors.duration ? durationText(minutes) : 'Horas:minutos (1:30) o con decimales (1,5).'}
          error={errors.duration?.message}
          {...register('duration', {
            validate: (v) => {
              const parsed = parseDurationMinutes(v);
              if (parsed === '') return 'Escribe cuánto tiempo';
              if (parsed === null) return 'Escribe la duración como 1:30 o 1,5';
              if (parsed < 1) return 'Debe ser al menos 1 minuto';
              return parsed <= 1440 || 'No puede pasar de 24 horas';
            },
          })}
        />
      </div>

      <Textarea label="Qué se hizo" rows={3} placeholder="Ajustes del formulario y pruebas" error={errors.description?.message} {...register('description', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })} />

      <Controller
        control={control}
        name="billable"
        render={({ field }) => (
          <div className="tsk-form__switch">
            <Switch checked={field.value} onChange={field.onChange} label="Facturable al cliente" />
            <span>
              Facturable al cliente
              <small>Solo marca las horas; no genera cobros.</small>
            </span>
          </div>
        )}
      />

      <div className="tsk-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={(editing && !isDirty) || noEmployee}>
          {editing ? 'Guardar cambios' : 'Registrar'}
        </Button>
      </div>
    </form>
  );
}
