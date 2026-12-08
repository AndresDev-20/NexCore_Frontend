import { Controller, useForm, useWatch } from 'react-hook-form';
import { createCalendarEvent, updateCalendarEvent } from '../../../api/calendar.api';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { Switch } from '../../../components/Switch/Switch';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { isoToZonedInput, zonedInputToIso } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { applyServerErrors } from '../../../utils/forms';
import { EVENT_TYPES, EVENT_VISIBILITY } from '../calendar-labels';

const FIELDS = ['title', 'type', 'visibility', 'startDate', 'endDate', 'startsAt', 'endsAt', 'location', 'description', 'clientId', 'projectId', 'attendeeUserIds'];
const NONE = { value: '', label: 'Ninguno' };

/**
 * Crear o editar un evento. Las horas se escriben en la zona de la empresa y
 * se envían en UTC. lookups: { users, clients, projects }.
 * state: { mode: 'create', date? } | { mode: 'edit', event }
 */
export function EventFormModal({ state, lookups, onClose, onSaved }) {
  const editing = state?.mode === 'edit';
  return (
    <Modal open={Boolean(state)} onClose={onClose} size="lg" title={editing ? 'Editar evento' : 'Nuevo evento'} description={editing ? undefined : 'Una reunión, un recordatorio o cualquier compromiso en el calendario.'}>
      {state && lookups && <EventForm key={state.event?.id ?? state.date ?? 'new'} state={state} lookups={lookups} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function EventForm({ state, lookups, onCancel, onSaved }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const timezone = me.company?.timezone ?? 'America/Bogota';
  const event = state.event;
  const editing = Boolean(event);
  const day = state.date ?? null;

  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm({
    defaultValues: {
      title: event?.title ?? '',
      type: event?.type ?? 'meeting',
      visibility: event?.visibility ?? 'private',
      allDay: event?.allDay ?? false,
      startDate: event?.startDate ?? day ?? '',
      endDate: event?.endDate ?? '',
      startsAt: event?.startsAt ? isoToZonedInput(event.startsAt, timezone) : day ? `${day}T09:00` : '',
      endsAt: event?.endsAt ? isoToZonedInput(event.endsAt, timezone) : day ? `${day}T10:00` : '',
      location: event?.location ?? '',
      description: event?.description ?? '',
      clientId: event?.client?.id ?? '',
      projectId: event?.project?.id ?? '',
      attendeeUserIds: event?.attendees.map((a) => a.id) ?? [],
    },
  });
  const [allDay, startDate, startsAt] = useWatch({ control, name: ['allDay', 'startDate', 'startsAt'] });

  const users = lookups.users.filter((u) => u.id !== me.id);
  const withCurrent = (list, current, label) => {
    const options = list.map((x) => ({ value: x.id, label: label(x) }));
    if (current && !options.some((o) => o.value === current.id)) options.push({ value: current.id, label: `${label(current)} (actual)` });
    return options;
  };

  const onSubmit = async (values) => {
    const payload = {
      title: values.title.trim(),
      type: values.type,
      visibility: values.visibility,
      allDay: values.allDay,
      startDate: values.allDay ? values.startDate : null,
      endDate: values.allDay ? values.endDate || null : null,
      startsAt: values.allDay ? null : zonedInputToIso(values.startsAt, timezone),
      endsAt: values.allDay ? null : zonedInputToIso(values.endsAt, timezone),
      location: values.location.trim() || null,
      description: values.description.trim() || null,
      clientId: values.clientId || null,
      projectId: values.projectId || null,
      attendeeUserIds: values.attendeeUserIds,
    };
    try {
      let saved;
      if (editing) {
        // Al cambiar entre todo el día y con hora se envían todas las fechas.
        const when = ['allDay', 'startDate', 'endDate', 'startsAt', 'endsAt'];
        const changed = Object.keys(dirtyFields).flatMap((f) => (when.includes(f) ? when : [f]));
        saved = await updateCalendarEvent(event.id, Object.fromEntries([...new Set(changed)].map((f) => [f, payload[f]])));
        toast.success('El evento se actualizó.');
      } else {
        saved = await createCalendarEvent(Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== null && v !== '')));
        toast.success(`"${saved.title}" quedó en el calendario.`);
      }
      onSaved(saved);
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      toast.error(errorMessage(error), { title: 'No se pudo guardar el evento' });
    }
  };

  return (
    <form className="cal-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <Input
        label="Título"
        required
        data-autofocus
        placeholder="Revisión de avance con el cliente"
        error={errors.title?.message}
        {...register('title', { validate: (v) => (v.trim().length >= 3 && v.trim().length <= 200) || 'Entre 3 y 200 caracteres' })}
      />
      <div className="cal-form__grid">
        <Select label="Tipo" options={Object.entries(EVENT_TYPES).map(([value, label]) => ({ value, label }))} {...register('type')} />
        <Select label="Quién lo ve" options={Object.entries(EVENT_VISIBILITY).map(([value, label]) => ({ value, label }))} {...register('visibility')} />
      </div>

      <section className="cal-form__section">
        <Controller
          control={control}
          name="allDay"
          render={({ field }) => (
            <div className="cal-form__switch">
              <Switch
                checked={field.value}
                onChange={(next) => {
                  // Al cambiar de modo se conserva la fecha ya elegida.
                  if (next && !getValues('startDate') && getValues('startsAt')) setValue('startDate', getValues('startsAt').slice(0, 10), { shouldDirty: true });
                  if (!next && !getValues('startsAt') && getValues('startDate')) setValue('startsAt', `${getValues('startDate')}T09:00`, { shouldDirty: true });
                  field.onChange(next);
                }}
                label="Todo el día"
              />
              <span>Todo el día</span>
            </div>
          )}
        />
        {allDay ? (
          <div className="cal-form__grid">
            <Input label="Día" type="date" required error={errors.startDate?.message} {...register('startDate', { validate: (v) => !allDay || Boolean(v) || 'Indica el día' })} />
            <Input
              label="Hasta (opcional)"
              type="date"
              min={startDate || undefined}
              hint="Para eventos de varios días."
              error={errors.endDate?.message}
              {...register('endDate', { validate: (v) => !allDay || !v || !startDate || v >= startDate || 'No puede ser anterior al inicio' })}
            />
          </div>
        ) : (
          <div className="cal-form__grid">
            <Input label="Inicio" type="datetime-local" required error={errors.startsAt?.message} {...register('startsAt', { validate: (v) => allDay || Boolean(v) || 'Indica la fecha y la hora' })} />
            <Input
              label="Fin (opcional)"
              type="datetime-local"
              min={startsAt || undefined}
              error={errors.endsAt?.message}
              {...register('endsAt', { validate: (v) => allDay || !v || !startsAt || v >= startsAt || 'No puede ser anterior al inicio' })}
            />
          </div>
        )}
        <p className="cal-form__hint">Horas en la zona de la empresa ({timezone}).</p>
      </section>

      <div className="cal-form__grid">
        <Input label="Lugar" placeholder="Sala 1, Google Meet…" error={errors.location?.message} {...register('location', { maxLength: { value: 200, message: 'Máximo 200 caracteres' } })} />
        {(lookups.clients.length > 0 || event?.client) && <Select label="Cliente" options={[NONE, ...withCurrent(lookups.clients, event?.client, (c) => c.name)]} error={errors.clientId?.message} {...register('clientId')} />}
        <Select label="Proyecto" options={[NONE, ...withCurrent(lookups.projects, event?.project, (p) => `${p.code} · ${p.name}`)]} error={errors.projectId?.message} {...register('projectId')} />
      </div>

      {users.length > 0 && (
        <fieldset className="cal-form__attendees">
          <legend>Invitados</legend>
          <div className="cal-form__people">
            {users.map((u) => (
              <label key={u.id} className="cal-form__person">
                <input type="checkbox" value={u.id} {...register('attendeeUserIds')} />
                <span>{u.fullName}</span>
              </label>
            ))}
          </div>
          {errors.attendeeUserIds && <p className="cal-form__error">{errors.attendeeUserIds.message}</p>}
          <p className="cal-form__hint">Los invitados nuevos reciben un aviso.</p>
        </fieldset>
      )}

      <Textarea label="Descripción" rows={3} error={errors.description?.message} {...register('description', { maxLength: { value: 5000, message: 'Máximo 5000 caracteres' } })} />

      <div className="cal-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={editing && !isDirty}>
          {editing ? 'Guardar cambios' : 'Crear evento'}
        </Button>
      </div>
    </form>
  );
}
