import { useForm, useWatch } from 'react-hook-form';
import { createDryBatch } from '../../../api/coffee.api';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { divideScaled } from '../../../utils/decimal';
import { errorMessage } from '../../../utils/errors';
import { applyServerErrors } from '../../../utils/forms';
import { parseMoneyInput } from '../../../utils/money-input';
import { moneyValidator } from '../../finance/finance-labels';
import { arrobasText, kilosText } from '../coffee-labels';

const FIELDS = ['producedOn', 'kilos', 'cherryKilos', 'lotId', 'notes'];
const valid = (v) => v && v !== null && Number(v) > 0;

/** Entrada de café pergamino seco a la bodega (Fase 35). */
export function DryBatchFormModal({ open, lookups, today, onClose, onSaved }) {
  return (
    <Modal open={open} onClose={onClose} title="Entrada a bodega" description="Los kilos de café pergamino seco que salieron del beneficio y secado. Los kilos de cereza son opcionales: sirven para ver el rendimiento.">
      {open && <DryBatchForm lookups={lookups} today={today} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function DryBatchForm({ lookups, today, onCancel, onSaved }) {
  const toast = useToast();
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { producedOn: today, kilos: '', cherryKilos: '', lotId: '', notes: '' } });
  const [kilos, cherry] = useWatch({ control, name: ['kilos', 'cherryKilos'] }).map(parseMoneyInput);
  const arrobas = valid(kilos) ? divideScaled(kilos, '12.5', { aScale: 2, bScale: 1, resultScale: 2 }) : null;
  const ratio = valid(kilos) && valid(cherry) ? divideScaled(cherry, kilos, { aScale: 2, bScale: 2, resultScale: 2 }) : null;

  const onSubmit = async (values) => {
    try {
      const saved = await createDryBatch({
        producedOn: values.producedOn,
        kilos: parseMoneyInput(values.kilos),
        cherryKilos: parseMoneyInput(values.cherryKilos) || undefined,
        lotId: values.lotId || undefined,
        notes: values.notes.trim() || undefined,
      });
      toast.success(`${saved.code}: ${kilosText(saved.kilos)} (${arrobasText(saved.arrobas)}) a la bodega.`, { title: 'Entrada registrada' });
      onSaved(saved);
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      toast.error(errorMessage(error), { title: 'No se pudo registrar la entrada' });
    }
  };

  return (
    <form className="finance-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="finance-form__grid">
        <Input
          label="Kilos de café seco"
          required
          inputMode="decimal"
          placeholder="250"
          data-autofocus
          hint={arrobas ? `${arrobasText(arrobas)}` : undefined}
          error={errors.kilos?.message}
          {...register('kilos', { validate: moneyValidator(parseMoneyInput, { required: true, positive: true }) })}
        />
        <Input
          label="Kilos de cereza usados"
          inputMode="decimal"
          placeholder="Opcional"
          hint={ratio ? `Rendimiento: ${String(Number(ratio)).replace('.', ',')} kg de cereza por kilo seco` : undefined}
          error={errors.cherryKilos?.message}
          {...register('cherryKilos', { validate: moneyValidator(parseMoneyInput, { positive: true }) })}
        />
        <Input label="Fecha" type="date" required max={today} error={errors.producedOn?.message} {...register('producedOn', { required: 'Elige la fecha', validate: (v) => v <= today || 'No puede ser futura' })} />
        <Select label="Lote" options={[{ value: '', label: 'Toda la finca' }, ...(lookups?.lots ?? []).map((l) => ({ value: l.id, label: l.name }))]} {...register('lotId')} />
        <Input label="Notas" className="finance-form__full" error={errors.notes?.message} {...register('notes', { maxLength: { value: 500, message: 'Máximo 500 caracteres' } })} />
      </div>
      <div className="finance-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting}>
          Registrar entrada
        </Button>
      </div>
    </form>
  );
}
