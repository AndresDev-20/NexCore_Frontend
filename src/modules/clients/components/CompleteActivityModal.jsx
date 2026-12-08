import { useForm } from 'react-hook-form';
import { completeActivity } from '../../../api/activities.api';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { localInputToIso, toLocalInputValue } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { applyServerErrors } from '../../../utils/forms';

/** Marcar un seguimiento como realizado, con su resultado. activity: la actividad o null. */
export function CompleteActivityModal({ activity, onClose, onSaved }) {
  return (
    <Modal open={Boolean(activity)} onClose={onClose} size="sm" title="Marcar como realizada" description={activity?.subject}>
      {activity && <CompleteForm key={activity.id} activity={activity} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function CompleteForm({ activity, onCancel, onSaved }) {
  const toast = useToast();
  const now = toLocalInputValue(new Date());
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { outcome: activity.outcome ?? '', completedAt: now } });

  const onSubmit = async (values) => {
    try {
      await completeActivity(activity.id, {
        outcome: values.outcome || undefined,
        completedAt: localInputToIso(values.completedAt) ?? undefined,
      });
      toast.success('Seguimiento completado.');
      onSaved();
    } catch (error) {
      if (applyServerErrors(error, setError, ['outcome', 'completedAt'])) return;
      toast.error(errorMessage(error), { title: 'No se pudo completar' });
    }
  };

  return (
    <form className="client-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <Textarea
        label="Resultado"
        rows={3}
        data-autofocus
        placeholder="¿Qué se habló o se acordó?"
        error={errors.outcome?.message}
        {...register('outcome', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })}
      />
      <Input
        label="Realizada el"
        type="datetime-local"
        max={now}
        error={errors.completedAt?.message}
        {...register('completedAt', { validate: (value) => !value || value <= now || 'No puede ser una fecha futura' })}
      />
      <div className="client-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting}>
          Completar
        </Button>
      </div>
    </form>
  );
}
