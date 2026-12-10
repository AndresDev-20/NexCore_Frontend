import { useForm, useWatch } from 'react-hook-form';
import { createCarePlan, updateCarePlan } from '../../../api/coffee.api';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { applyServerErrors, dirtyValues } from '../../../utils/forms';
import { ACTIVITY_OPTIONS, ACTIVITY_TYPES, intervalText } from '../coffee-labels';

const FIELDS = ['lotId', 'activityType', 'intervalValue', 'intervalUnit', 'startOn', 'notes'];
const MAX = { week: 104, month: 24 };

/**
 * Una labor del plan (Fase 34): cada cuánto toca (abono cada 4 meses, limpia
 * cada 6 semanas…), para un lote o para toda la finca. La próxima fecha sale
 * de la última vez que registraste esa labor.
 * state: null | { plan } (editar) | { lotId? } (nueva)
 */
export function CarePlanFormModal({ state, lots, onClose, onSaved }) {
  const plan = state?.plan ?? null;
  return (
    <Modal open={Boolean(state)} onClose={onClose} size="md" title={plan ? 'Editar labor del plan' : 'Nueva labor del plan'} description="Cada cuánto hay que hacerla. Te avisamos cuando se acerque o se pase.">
      {state && <CarePlanForm key={plan?.id ?? 'new'} plan={plan} defaults={state} lots={lots} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function CarePlanForm({ plan, defaults, lots, onCancel, onSaved }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const today = todayIn(me.company?.timezone);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm({
    defaultValues: {
      lotId: plan ? plan.lot?.id ?? '' : defaults.lotId ?? '',
      activityType: plan?.activityType ?? 'fertilizer',
      intervalValue: String(plan?.intervalValue ?? 4),
      intervalUnit: plan?.intervalUnit ?? 'month',
      startOn: plan?.startOn ?? today,
      notes: plan?.notes ?? '',
    },
  });
  const [value, unit] = useWatch({ control, name: ['intervalValue', 'intervalUnit'] });
  const valid = /^\d{1,3}$/.test(String(value).trim()) && Number(value) >= 1 && Number(value) <= MAX[unit];

  const onSubmit = async (values) => {
    const payload = {
      lotId: values.lotId || null,
      activityType: values.activityType,
      intervalValue: Number(values.intervalValue),
      intervalUnit: values.intervalUnit,
      startOn: values.startOn,
      notes: values.notes.trim() || null,
    };
    try {
      const saved = plan ? await updateCarePlan(plan.id, dirtyValues(dirtyFields, payload)) : await createCarePlan(payload);
      toast.success(`${ACTIVITY_TYPES[saved.activityType].label} · ${intervalText(saved.intervalValue, saved.intervalUnit).toLowerCase()} · ${saved.lot?.name ?? 'toda la finca'}.`, {
        title: plan ? 'Labor actualizada' : 'Labor agregada al plan',
      });
      onSaved(saved);
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      toast.error(errorMessage(error), { title: 'No se pudo guardar la labor' });
    }
  };

  return (
    <form className="finance-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="finance-form__grid">
        <Select label="Labor" required options={ACTIVITY_OPTIONS} error={errors.activityType?.message} data-autofocus {...register('activityType')} />
        <Select
          label="Lote"
          options={[{ value: '', label: 'Toda la finca' }, ...lots.map((l) => ({ value: l.id, label: l.name }))]}
          error={errors.lotId?.message}
          {...register('lotId')}
        />
        <Input
          label="Cada"
          required
          inputMode="numeric"
          error={errors.intervalValue?.message}
          hint={valid ? intervalText(Number(value), unit) : undefined}
          {...register('intervalValue', { validate: (v) => (/^\d{1,3}$/.test(String(v).trim()) && Number(v) >= 1 && Number(v) <= MAX[unit]) || `Entre 1 y ${MAX[unit]}` })}
        />
        <Select
          label="Unidad"
          options={[
            { value: 'month', label: 'Meses' },
            { value: 'week', label: 'Semanas' },
          ]}
          {...register('intervalUnit')}
        />
        <Input
          label="Empieza el"
          type="date"
          hint="Si nunca la has registrado, la primera vez toca en esta fecha"
          className="finance-form__full"
          error={errors.startOn?.message}
          {...register('startOn', { required: 'Elige la fecha' })}
        />
        <Textarea label="Notas" rows={2} className="finance-form__full" placeholder="Qué producto se usa, cuántos bultos por lote…" error={errors.notes?.message} {...register('notes', { maxLength: { value: 500, message: 'Máximo 500 caracteres' } })} />
      </div>
      <div className="finance-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {plan ? 'Guardar cambios' : 'Agregar al plan'}
        </Button>
      </div>
    </form>
  );
}
