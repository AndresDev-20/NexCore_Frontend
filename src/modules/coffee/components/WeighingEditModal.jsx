import { useForm } from 'react-hook-form';
import { updateWeighing } from '../../../api/coffee.api';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatMoney } from '../../../utils/format';
import { applyServerErrors, dirtyValues } from '../../../utils/forms';
import { parseMoneyInput } from '../../../utils/money-input';
import { moneyValidator } from '../../finance/finance-labels';
import { SLOTS, kilosText } from '../coffee-labels';

const FIELDS = ['weighDate', 'slot', 'kilos', 'pricePerKg', 'lotId', 'notes'];
const SLOT_OPTIONS = Object.entries(SLOTS).map(([value, { label }]) => ({ value, label }));
const decimalText = (v) => (v ? String(Number(v)).replace('.', ',') : '');

/** Corregir un pesaje sin pagar (Fase 35): kilos, momento, fecha, precio, lote y notas. */
export function WeighingEditModal({ weighing, lookups, today, onClose, onSaved }) {
  return (
    <Modal open={Boolean(weighing)} onClose={onClose} title={weighing ? `Corregir pesaje de ${weighing.picker.name}` : ''} description="Si cambias la fecha y dejas el precio igual, se usa el precio del kilo de esa fecha.">
      {weighing && <WeighingForm key={weighing.id} weighing={weighing} lookups={lookups} today={today} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function WeighingForm({ weighing, lookups, today, onCancel, onSaved }) {
  const toast = useToast();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm({
    defaultValues: {
      weighDate: weighing.weighDate,
      slot: weighing.slot,
      kilos: decimalText(weighing.kilos),
      pricePerKg: decimalText(weighing.pricePerKg),
      lotId: weighing.lot?.id ?? '',
      notes: weighing.notes ?? '',
    },
  });

  const onSubmit = async (values) => {
    const payload = {
      weighDate: values.weighDate,
      slot: values.slot,
      kilos: parseMoneyInput(values.kilos),
      pricePerKg: parseMoneyInput(values.pricePerKg),
      lotId: values.lotId || null,
      notes: values.notes.trim() || null,
    };
    const changed = dirtyValues(dirtyFields, payload);
    if (Object.keys(changed).length === 0) return onCancel();
    try {
      const saved = await updateWeighing(weighing.id, changed);
      toast.success(`${saved.picker.name}: ${kilosText(saved.kilos)} a ${formatMoney(saved.pricePerKg, lookups?.baseCurrency)} el kilo.`, { title: 'Pesaje corregido' });
      onSaved(saved);
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      toast.error(errorMessage(error), { title: 'No se pudo corregir el pesaje' });
    }
  };

  return (
    <form className="finance-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="finance-form__grid">
        <Input label="Kilos" required inputMode="decimal" data-autofocus error={errors.kilos?.message} {...register('kilos', { validate: moneyValidator(parseMoneyInput, { required: true, positive: true }) })} />
        <Select label="Momento" options={SLOT_OPTIONS} {...register('slot')} />
        <Input label="Fecha" type="date" required max={today} error={errors.weighDate?.message} {...register('weighDate', { required: 'Elige la fecha', validate: (v) => v <= today || 'No puede ser futura' })} />
        <Input label="Precio del kilo" inputMode="decimal" error={errors.pricePerKg?.message} {...register('pricePerKg', { validate: moneyValidator(parseMoneyInput, { required: true, positive: true }) })} />
        <Select label="Lote" options={[{ value: '', label: 'Toda la finca' }, ...(lookups?.lots ?? []).map((l) => ({ value: l.id, label: l.name }))]} {...register('lotId')} />
        <Input label="Notas" error={errors.notes?.message} {...register('notes', { maxLength: { value: 300, message: 'Máximo 300 caracteres' } })} />
      </div>
      <div className="finance-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting}>
          Guardar corrección
        </Button>
      </div>
    </form>
  );
}
