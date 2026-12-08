import { CalendarClock, CheckCircle2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { createActivity } from '../../../api/activities.api';
import { listOpportunities } from '../../../api/opportunities.api';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { Segmented } from '../../../components/Segmented/Segmented';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { localInputToIso, toLocalInputValue } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { applyServerErrors } from '../../../utils/forms';
import { ACTIVITY_TYPES } from '../client-labels';
import { ownerOptions, useCrmOptions } from '../hooks/useCrmOptions';

const MODES = [
  { value: 'log', label: 'Ya ocurrió', icon: CheckCircle2 },
  { value: 'schedule', label: 'Programar', icon: CalendarClock },
];

/** Mañana a las 9:00 (hora local): sugerencia para un seguimiento. */
function tomorrowAtNine() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(9, 0, 0, 0);
  return toLocalInputValue(date);
}

/**
 * Registrar algo que ya pasó o programar un seguimiento.
 * state: { client, contacts, mode: 'log' | 'schedule' }
 * Las oportunidades abiertas del cliente se cargan aquí.
 */
export function ActivityFormModal({ state, onClose, onSaved }) {
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      size="md"
      title="Nueva actividad"
      description={state ? `Cliente: ${state.client.name}` : undefined}
    >
      {state && <ActivityForm state={state} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function ActivityForm({ state, onCancel, onSaved }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const { users } = useCrmOptions();
  const [opportunities, setOpportunities] = useState([]);

  useEffect(() => {
    let active = true;
    listOpportunities({ clientId: state.client.id, status: 'open', limit: 100 })
      .then(({ rows }) => active && setOpportunities(rows))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [state.client.id]);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      mode: state.mode ?? 'log',
      type: 'call',
      subject: '',
      details: '',
      outcome: '',
      contactId: state.contacts.find((c) => c.isPrimary)?.id ?? '',
      opportunityId: '',
      scheduledAt: tomorrowAtNine(),
      completedAt: toLocalInputValue(new Date()),
      assignedUserId: me.id,
    },
  });

  register('mode');
  const [mode, type] = useWatch({ control, name: ['mode', 'type'] });
  const scheduling = mode === 'schedule';

  const changeMode = (next) => {
    setValue('mode', next);
    // Las notas no se programan.
    if (next === 'schedule' && getValues('type') === 'note') setValue('type', 'call');
  };

  const onSubmit = async (values) => {
    const payload = {
      clientId: state.client.id,
      type: values.type,
      subject: values.subject,
      details: values.details || undefined,
      contactId: values.contactId || undefined,
      opportunityId: values.opportunityId || undefined,
    };
    if (scheduling) {
      payload.scheduledAt = localInputToIso(values.scheduledAt);
      payload.assignedUserId = values.assignedUserId || undefined;
    } else {
      payload.completedAt = localInputToIso(values.completedAt) ?? undefined;
      payload.outcome = values.outcome || undefined;
    }

    try {
      await createActivity(payload);
      toast.success(scheduling ? 'Seguimiento programado.' : 'Actividad registrada.');
      onSaved();
    } catch (error) {
      if (applyServerErrors(error, setError, ['type', 'subject', 'details', 'outcome', 'contactId', 'opportunityId', 'scheduledAt', 'completedAt', 'assignedUserId'])) return;
      toast.error(errorMessage(error), { title: 'No se pudo guardar la actividad' });
    }
  };

  const typeOptions = ACTIVITY_TYPES.filter((t) => !(scheduling && t.value === 'note'));
  const now = toLocalInputValue(new Date());

  return (
    <form className="client-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <Segmented label="Tipo de registro" options={MODES} value={mode} onChange={changeMode} />

      <div className="client-form__grid">
        <Select label="Tipo" options={typeOptions} error={errors.type?.message} {...register('type')} />
        {scheduling ? (
          <Input
            label="Programada para"
            type="datetime-local"
            required
            error={errors.scheduledAt?.message}
            {...register('scheduledAt', {
              validate: (value) => {
                if (!getValues('mode') || getValues('mode') !== 'schedule') return true;
                if (!value) return 'Indica la fecha y la hora';
                return value > now || 'Para algo que ya pasó, usa "Ya ocurrió"';
              },
            })}
          />
        ) : (
          <Input
            label="Cuándo ocurrió"
            type="datetime-local"
            max={now}
            error={errors.completedAt?.message}
            {...register('completedAt', {
              validate: (value) => getValues('mode') === 'schedule' || !value || value <= now || 'No puede ser una fecha futura',
            })}
          />
        )}
        <Input
          label="Asunto"
          required
          data-autofocus
          className="client-form__full"
          placeholder={scheduling ? 'Ej.: Llamar para revisar la propuesta' : type === 'note' ? 'Ej.: Le interesa automatizar facturación' : 'Ej.: Llamada de seguimiento'}
          error={errors.subject?.message}
          {...register('subject', {
            validate: (value) => {
              const length = value.trim().length;
              return (length >= 3 && length <= 160) || 'El asunto debe tener entre 3 y 160 caracteres';
            },
          })}
        />
        <Select
          label="Contacto"
          options={[{ value: '', label: 'Sin contacto' }, ...state.contacts.map((c) => ({ value: c.id, label: c.fullName }))]}
          error={errors.contactId?.message}
          {...register('contactId')}
        />
        <Select
          label="Oportunidad"
          options={[{ value: '', label: 'Sin oportunidad' }, ...opportunities.map((o) => ({ value: o.id, label: o.title }))]}
          error={errors.opportunityId?.message}
          {...register('opportunityId')}
        />
        {scheduling && (
          <Select
            label="Responsable"
            className="client-form__full"
            options={ownerOptions(me, users).filter((o) => o.value)}
            error={errors.assignedUserId?.message}
            {...register('assignedUserId')}
          />
        )}
        <Textarea
          label="Detalle"
          rows={3}
          className="client-form__full"
          error={errors.details?.message}
          {...register('details', { maxLength: { value: 2000, message: 'Máximo 2000 caracteres' } })}
        />
        {!scheduling && type !== 'note' && (
          <Textarea
            label="Resultado"
            rows={2}
            className="client-form__full"
            placeholder="Ej.: Pide cotización formal para la próxima semana"
            error={errors.outcome?.message}
            {...register('outcome', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })}
          />
        )}
      </div>

      <div className="client-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {scheduling ? 'Programar seguimiento' : 'Registrar actividad'}
        </Button>
      </div>
    </form>
  );
}
