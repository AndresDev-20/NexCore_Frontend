import { Percent } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { createContractService, updateRecurringService } from '../../../api/contracts.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { addDecimal, percentOf } from '../../../utils/decimal';
import { errorMessage } from '../../../utils/errors';
import { formatMoney, formatNumber } from '../../../utils/format';
import { applyServerErrors } from '../../../utils/forms';
import { parseMoneyInput } from '../../../utils/money-input';
import { categoryOptions } from '../../finance/finance-labels';
import { SERVICE_CYCLES } from '../contract-labels';

const FIELDS = ['name', 'description', 'categoryId', 'subtotal', 'taxAmount', 'currencyCode', 'billingCycle', 'startDate', 'endDate', 'notes'];
/** Fijos después del primer cobro (como el backend). */
const LOCKED_AFTER_BILLING = ['currencyCode', 'billingCycle', 'startDate'];
const VAT_PERCENT = 19;

const amountText = (value) => (value ? formatNumber(value, { minimumFractionDigits: 0, maximumFractionDigits: 2 }) : '');
const validAmount = (v) => typeof v === 'string' && /^\d{1,16}(\.\d{1,2})?$/.test(v);

/**
 * Crear o editar un servicio recurrente del contrato (contracts.update).
 * state: { mode: 'create' } | { mode: 'edit', service }
 */
export function ServiceFormModal({ state, contract, lookups, onClose, onSaved }) {
  const editing = state?.mode === 'edit';
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      size="lg"
      title={editing ? `Editar ${state.service.name}` : 'Nuevo servicio recurrente'}
      description={editing ? undefined : `Lo que se cobra cada período dentro de ${contract.code}.`}
    >
      {state && lookups && <ServiceForm key={state.service?.id ?? 'new'} service={state.service} contract={contract} lookups={lookups} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function ServiceForm({ service, contract, lookups, onCancel, onSaved }) {
  const toast = useToast();
  const editing = Boolean(service);
  const billed = editing && service.nextPeriodIndex > 0;
  const onlyNotes = editing && service.status === 'ended';

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm({
    defaultValues: {
      name: service?.name ?? '',
      description: service?.description ?? '',
      categoryId: service?.category?.id ?? '',
      subtotal: amountText(service?.subtotal),
      taxAmount: editing ? amountText(service.taxAmount) : '',
      currencyCode: service?.currencyCode ?? contract.currencyCode ?? lookups.baseCurrency,
      billingCycle: service?.billingCycle ?? 'monthly',
      startDate: service?.startDate ?? contract.startDate ?? '',
      endDate: service?.endDate ?? '',
      notes: service?.notes ?? '',
    },
  });

  const [subtotal, taxAmount, currencyCode, billingCycle, startDate] = useWatch({ control, name: ['subtotal', 'taxAmount', 'currencyCode', 'billingCycle', 'startDate'] });
  const parsedSubtotal = parseMoneyInput(subtotal);
  const parsedTax = parseMoneyInput(taxAmount);
  const total = validAmount(parsedSubtotal) ? addDecimal(parsedSubtotal, validAmount(parsedTax) ? parsedTax : '0') : null;
  const cycle = SERVICE_CYCLES[billingCycle];

  const categories = categoryOptions(lookups.incomeCategories);
  if (service?.category && !categories.some((c) => c.value === service.category.id)) categories.push({ value: service.category.id, label: `${service.category.name} (inactiva)` });
  const currencies = lookups.currencies.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }));
  if (service?.currencyCode && !currencies.some((c) => c.value === service.currencyCode)) currencies.push({ value: service.currencyCode, label: `${service.currencyCode} (inactiva)` });

  const moneyRule = (required) => ({
    validate: (v) => {
      const text = String(v ?? '').trim();
      if (!text) return required ? 'Escribe el valor' : true;
      const parsed = parseMoneyInput(text);
      return (parsed !== null && validAmount(parsed)) || 'Escribe un valor válido, por ejemplo 1.500.000 (máximo 2 decimales)';
    },
  });

  const applyVat = () => {
    if (!validAmount(parsedSubtotal)) {
      setError('subtotal', { type: 'manual', message: 'Escribe primero el subtotal' }, { shouldFocus: true });
      return;
    }
    setValue('taxAmount', amountText(percentOf(parsedSubtotal, VAT_PERCENT)), { shouldDirty: true, shouldValidate: true });
  };

  const onSubmit = async (values) => {
    const payload = {
      name: values.name.trim(),
      description: values.description.trim(),
      categoryId: values.categoryId,
      subtotal: parseMoneyInput(values.subtotal),
      taxAmount: parseMoneyInput(values.taxAmount) || '0',
      currencyCode: values.currencyCode,
      billingCycle: values.billingCycle,
      startDate: values.startDate,
      endDate: values.endDate,
      notes: values.notes.trim(),
    };
    try {
      if (editing) {
        const changed = FIELDS.filter((f) => dirtyFields[f] && !(billed && LOCKED_AFTER_BILLING.includes(f)));
        // El backend recalcula el total con subtotal e IVA: se envían juntos.
        if (changed.includes('subtotal') || changed.includes('taxAmount')) changed.push('subtotal', 'taxAmount');
        const saved = await updateRecurringService(service.id, Object.fromEntries([...new Set(changed)].map((f) => [f, payload[f]])));
        toast.success(`"${saved.name}" se actualizó.`);
        onSaved(saved);
      } else {
        const body = Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== '' && v !== null));
        const created = await createContractService(contract.id, body);
        toast.success(`El servicio "${created.name}" quedó registrado.`);
        onSaved(created);
      }
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      if (error.status === 409 && error.details?.[0]?.field && FIELDS.includes(error.details[0].field)) {
        setError(error.details[0].field, { type: 'server', message: error.message }, { shouldFocus: true });
        return;
      }
      toast.error(errorMessage(error), { title: 'No se pudo guardar el servicio' });
    }
  };

  if (onlyNotes) {
    return (
      <form className="ctr-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Alert tone="info" title="Servicio terminado">
          Solo se pueden cambiar sus notas. Un servicio nuevo se registra aparte.
        </Alert>
        <Textarea label="Notas" rows={3} data-autofocus error={errors.notes?.message} {...register('notes', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })} />
        <div className="ctr-form__actions">
          <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
            Guardar notas
          </Button>
        </div>
      </form>
    );
  }

  const lockedHint = billed ? 'Fijo: ya se cobraron períodos de este servicio.' : undefined;

  return (
    <form className="ctr-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      {billed && (
        <Alert tone="info" title="Ya tiene cobros">
          El inicio, la moneda y la periodicidad quedan fijos. Los cambios de importe rigen para los próximos cobros; para cambiar lo demás, termina este servicio y crea otro.
        </Alert>
      )}
      <div className="ctr-form__grid">
        <Input
          label="Nombre"
          required
          data-autofocus
          placeholder="Mantenimiento mensual"
          className="ctr-form__full"
          error={errors.name?.message}
          {...register('name', { validate: (v) => (v.trim().length >= 3 && v.trim().length <= 150) || 'El nombre debe tener entre 3 y 150 caracteres' })}
        />
        <Select
          label="Categoría de ingreso"
          required
          placeholder="Elige la categoría"
          options={categories}
          error={errors.categoryId?.message}
          {...register('categoryId', { required: 'Elige la categoría de ingreso' })}
        />
        <Select
          label="Periodicidad"
          options={Object.entries(SERVICE_CYCLES).map(([value, { label }]) => ({ value, label }))}
          disabled={billed}
          hint={lockedHint}
          error={errors.billingCycle?.message}
          {...register('billingCycle')}
        />
      </div>

      <section className="ctr-form__section">
        <h4 className="ctr-form__title">Importe por período</h4>
        <div className="ctr-form__grid ctr-form__grid--three">
          <Select label="Moneda" options={currencies} disabled={billed} hint={lockedHint} error={errors.currencyCode?.message} {...register('currencyCode')} />
          <Input label="Subtotal" required inputMode="decimal" suffix={currencyCode} placeholder="1.500.000" error={errors.subtotal?.message} {...register('subtotal', moneyRule(true))} />
          <div className="ctr-form__tax">
            <Input label="IVA" inputMode="decimal" suffix={currencyCode} placeholder="0" error={errors.taxAmount?.message} {...register('taxAmount', moneyRule(false))} />
            <Button variant="secondary" size="sm" icon={Percent} onClick={applyVat} title={`IVA del ${VAT_PERCENT} %`}>
              {VAT_PERCENT}
            </Button>
          </div>
        </div>
        <p className="ctr-empty">
          {total
            ? `Cada período se cobra ${formatMoney(total, currencyCode)}${cycle.months > 1 ? `. En el MRR cuenta su subtotal dividido entre ${cycle.months} (sin IVA)` : ''}.`
            : 'Escribe el subtotal para ver el total por período.'}
        </p>
      </section>

      <section className="ctr-form__section">
        <h4 className="ctr-form__title">Vigencia</h4>
        <div className="ctr-form__grid">
          <Input
            label="Desde"
            type="date"
            required
            min={contract.startDate ?? undefined}
            disabled={billed}
            hint={lockedHint ?? 'Los períodos se cuentan desde esta fecha. No antes del inicio del contrato.'}
            error={errors.startDate?.message}
            {...register('startDate', {
              validate: (v) => {
                if (billed) return true;
                if (!v) return 'Indica desde cuándo se cobra';
                return !contract.startDate || v >= contract.startDate || `No puede empezar antes que el contrato (${contract.startDate})`;
              },
            })}
          />
          <Input
            label="Hasta"
            type="date"
            min={startDate || undefined}
            hint="Vacío = mientras el contrato esté vigente."
            error={errors.endDate?.message}
            {...register('endDate', { validate: (v, values) => !v || !values.startDate || v >= values.startDate || 'No puede ser anterior al inicio' })}
          />
        </div>
      </section>

      <Input label="Descripción" placeholder="Incluye 10 horas de ajustes al mes" error={errors.description?.message} {...register('description', { maxLength: { value: 500, message: 'Máximo 500 caracteres' } })} />
      <Textarea label="Notas" rows={2} error={errors.notes?.message} {...register('notes', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })} />

      <div className="ctr-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={editing && !isDirty}>
          {editing ? 'Guardar cambios' : 'Agregar servicio'}
        </Button>
      </div>
    </form>
  );
}
