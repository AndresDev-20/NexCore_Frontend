import { CalendarDays } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { createExchangeRate, updateExchangeRate } from '../../../../api/currencies.api';
import { Button } from '../../../../components/Button/Button';
import { Input } from '../../../../components/Form/Input';
import { Select } from '../../../../components/Form/Select';
import { Textarea } from '../../../../components/Form/Textarea';
import { Modal } from '../../../../components/Modal/Modal';
import { useToast } from '../../../../hooks/useToast';
import { addDays, todayIn } from '../../../../utils/dates';
import { errorMessage } from '../../../../utils/errors';
import { applyServerErrors } from '../../../../utils/forms';
import { formatDateOnly, formatRate, normalizeRateInput } from '../../../../utils/format';

const RATE_PATTERN = /^\d{1,12}(\.\d{1,6})?$/;

function validateRate(value) {
  const normalized = normalizeRateInput(value);
  if (!normalized) return 'Ingresa la tasa';
  if (!RATE_PATTERN.test(normalized)) {
    return 'Usa solo números, con coma o punto decimal y máximo 6 decimales (sin separador de miles)';
  }
  if (!/[1-9]/.test(normalized)) return 'La tasa debe ser mayor que cero';
  return true;
}

/**
 * Registrar una tasa nueva o corregir una existente.
 * Al corregir solo cambian la tasa y la nota (la moneda y la fecha son fijas).
 */
export function RateFormModal({ open, onClose, rate, currencies, defaultCurrency, baseCurrency, timeZone, onSaved }) {
  const editing = Boolean(rate);
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={editing ? 'Corregir tasa de cambio' : 'Registrar tasa de cambio'}
      description={
        editing
          ? `${rate.currencyCode} vigente desde ${formatDateOnly(rate.effectiveDate)}. La corrección queda en auditoría.`
          : 'Una tasa por moneda y día. Se usará desde la fecha de vigencia.'
      }
    >
      {open && (
        <RateForm
          rate={rate}
          currencies={currencies}
          defaultCurrency={defaultCurrency}
          baseCurrency={baseCurrency}
          timeZone={timeZone}
          onCancel={onClose}
          onSaved={onSaved}
        />
      )}
    </Modal>
  );
}

function RateForm({ rate, currencies, defaultCurrency, baseCurrency, timeZone, onCancel, onSaved }) {
  const toast = useToast();
  const editing = Boolean(rate);
  const today = todayIn(timeZone);

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm({
    defaultValues: editing
      ? {
          currencyCode: rate.currencyCode,
          effectiveDate: rate.effectiveDate,
          rate: formatRate(rate.rate).replace(/\./g, ''),
          notes: rate.notes ?? '',
        }
      : {
          currencyCode: defaultCurrency ?? currencies[0]?.code ?? '',
          effectiveDate: today,
          rate: '',
          notes: '',
        },
  });

  const currencyCode = useWatch({ control, name: 'currencyCode' });

  const onSubmit = async (values) => {
    try {
      if (editing) {
        const changes = {};
        if (dirtyFields.rate) changes.rate = normalizeRateInput(values.rate);
        if (dirtyFields.notes) changes.notes = values.notes;
        await updateExchangeRate(rate.id, changes);
        toast.success(`La tasa de ${rate.currencyCode} se corrigió.`);
      } else {
        await createExchangeRate({
          currencyCode: values.currencyCode,
          effectiveDate: values.effectiveDate,
          rate: normalizeRateInput(values.rate),
          notes: values.notes || undefined,
        });
        toast.success(`Tasa de ${values.currencyCode} registrada para ${formatDateOnly(values.effectiveDate)}.`);
      }
      onSaved();
    } catch (error) {
      if (!applyServerErrors(error, setError, ['currencyCode', 'effectiveDate', 'rate', 'notes'])) {
        toast.error(errorMessage(error), { title: 'No se pudo guardar la tasa' });
      }
    }
  };

  return (
    <form className="settings-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <Select
        label="Moneda"
        options={currencies.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))}
        disabled={editing}
        error={errors.currencyCode?.message}
        {...register('currencyCode', { required: 'Elige la moneda' })}
      />
      <Input
        label="Vigente desde"
        type="date"
        icon={CalendarDays}
        max={addDays(today, 1)}
        disabled={editing}
        hint={editing ? undefined : 'Como máximo mañana (la TRM se publica el día anterior).'}
        error={errors.effectiveDate?.message}
        {...register('effectiveDate', { required: 'Elige la fecha de vigencia' })}
      />
      <Input
        label="Tasa"
        inputMode="decimal"
        placeholder="4012,50"
        suffix={`${baseCurrency} por 1 ${currencyCode || '—'}`}
        error={errors.rate?.message}
        {...register('rate', { validate: validateRate })}
      />
      <Textarea
        label="Nota"
        rows={2}
        placeholder="Fuente o motivo (p. ej. TRM Banco de la República)"
        error={errors.notes?.message}
        {...register('notes', { maxLength: { value: 255, message: 'Máximo 255 caracteres' } })}
      />
      <div className="settings-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {editing ? 'Guardar corrección' : 'Registrar tasa'}
        </Button>
      </div>
    </form>
  );
}
