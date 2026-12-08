import { Percent } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { createProductPrice, updateProductPrice } from '../../../api/products.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { addDecimal, divideByInteger, percentOf } from '../../../utils/decimal';
import { errorMessage } from '../../../utils/errors';
import { formatMoney, formatNumber } from '../../../utils/format';
import { applyServerErrors } from '../../../utils/forms';
import { parseMoneyInput } from '../../../utils/money-input';
import { SERVICE_CYCLES } from '../../contracts/contract-labels';
import { categoryOptions } from '../../finance/finance-labels';

const FIELDS = ['planCode', 'billingCycle', 'currencyCode', 'subtotal', 'taxAmount', 'categoryId', 'notes'];
const VAT_PERCENT = 19;
const amountText = (value) => (value ? formatNumber(value, { minimumFractionDigits: 0, maximumFractionDigits: 2 }) : '');
const validAmount = (v) => typeof v === 'string' && /^\d{1,16}(\.\d{1,2})?$/.test(v);

/**
 * Crear o editar el precio de un plan (products.manage).
 * state: { mode: 'create', planCode? } | { mode: 'edit', price }
 * plans: [{ code, name }] del manifiesto vigente · lookups: { currencies, incomeCategories, baseCurrency }
 */
export function PriceFormModal({ state, product, plans, lookups, onClose, onSaved }) {
  const editing = state?.mode === 'edit';
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      size="lg"
      title={editing ? `Precio del plan ${state.price.planName}` : 'Nuevo precio'}
      description={editing ? undefined : `Lo que paga un cliente por un plan de ${product.name} en cada período.`}
    >
      {state && !lookups && (
        <Alert tone="warning" title="No se pudieron cargar las monedas y categorías">
          Para poner precios necesitas ver los catálogos de Contratos (permiso contracts.read).
        </Alert>
      )}
      {state && lookups && (
        <PriceForm key={state.price?.id ?? state.planCode ?? 'new'} state={state} product={product} plans={plans} lookups={lookups} onCancel={onClose} onSaved={onSaved} />
      )}
    </Modal>
  );
}

function PriceForm({ state, product, plans, lookups, onCancel, onSaved }) {
  const toast = useToast();
  const price = state.price;
  const editing = Boolean(price);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm({
    defaultValues: {
      planCode: price?.planCode ?? state.planCode ?? plans[0]?.code ?? '',
      billingCycle: price?.billingCycle ?? 'monthly',
      currencyCode: price?.currencyCode ?? lookups.baseCurrency,
      subtotal: amountText(price?.subtotal),
      taxAmount: editing ? amountText(price.taxAmount) : '',
      categoryId: price?.category?.id ?? '',
      notes: price?.notes ?? '',
    },
  });

  const [subtotal, taxAmount, currencyCode, billingCycle] = useWatch({ control, name: ['subtotal', 'taxAmount', 'currencyCode', 'billingCycle'] });
  const parsedSubtotal = parseMoneyInput(subtotal);
  const parsedTax = parseMoneyInput(taxAmount);
  const total = validAmount(parsedSubtotal) ? addDecimal(parsedSubtotal, validAmount(parsedTax) ? parsedTax : '0') : null;
  const cycle = SERVICE_CYCLES[billingCycle];

  const categories = categoryOptions(lookups.incomeCategories);
  if (price?.category && !categories.some((c) => c.value === price.category.id)) categories.push({ value: price.category.id, label: `${price.category.name} (inactiva)` });
  const currencies = lookups.currencies.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }));
  if (price && !currencies.some((c) => c.value === price.currencyCode)) currencies.push({ value: price.currencyCode, label: price.currencyCode });
  const planOptions = plans.map((p) => ({ value: p.code, label: p.name }));
  if (price && !planOptions.some((p) => p.value === price.planCode)) planOptions.push({ value: price.planCode, label: `${price.planName} (fuera del manifiesto)` });

  const moneyRule = (required) => ({
    validate: (v) => {
      const text = String(v ?? '').trim();
      if (!text) return required ? 'Escribe el valor' : true;
      const parsed = parseMoneyInput(text);
      return (parsed !== null && validAmount(parsed)) || 'Escribe un valor válido, por ejemplo 150.000 (máximo 2 decimales)';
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
      planCode: values.planCode,
      billingCycle: values.billingCycle,
      currencyCode: values.currencyCode,
      subtotal: parseMoneyInput(values.subtotal),
      taxAmount: parseMoneyInput(values.taxAmount) || '0',
      categoryId: values.categoryId,
      notes: values.notes.trim() || null,
    };
    try {
      let saved;
      if (editing) {
        const changed = ['subtotal', 'taxAmount', 'categoryId', 'notes'].filter((f) => dirtyFields[f]);
        // El backend recalcula el total con subtotal e IVA: van juntos.
        if (changed.includes('subtotal') || changed.includes('taxAmount')) changed.push('subtotal', 'taxAmount');
        saved = await updateProductPrice(product.id, price.id, Object.fromEntries([...new Set(changed)].map((f) => [f, payload[f]])));
        toast.success(`El precio del plan ${saved.planName} se actualizó.`);
      } else {
        saved = await createProductPrice(product.id, Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== null)));
        toast.success(`Plan ${saved.planName}: ${formatMoney(saved.total, saved.currencyCode)} ${SERVICE_CYCLES[saved.billingCycle].short}.`);
      }
      onSaved(saved);
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      if (error.status === 409 && error.details?.[0]?.field === 'planCode') {
        setError('planCode', { type: 'server', message: error.message }, { shouldFocus: true });
        return;
      }
      toast.error(errorMessage(error), { title: 'No se pudo guardar el precio' });
    }
  };

  const fixedHint = editing ? 'Fijo: para otro plan, periodicidad o moneda crea otro precio.' : undefined;

  return (
    <form className="prd-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      {editing && (
        <Alert tone="info" title="Los cambios rigen para las licencias nuevas">
          Las licencias que ya se cobran con este precio conservan el importe de su servicio recurrente.
        </Alert>
      )}
      <div className="prd-form__grid prd-form__grid--three">
        <Select label="Plan" required options={planOptions} disabled={editing} hint={fixedHint} error={errors.planCode?.message} {...register('planCode', { required: 'Elige el plan' })} />
        <Select
          label="Periodicidad"
          options={Object.entries(SERVICE_CYCLES).map(([value, { label }]) => ({ value, label }))}
          disabled={editing}
          error={errors.billingCycle?.message}
          {...register('billingCycle')}
        />
        <Select label="Moneda" options={currencies} disabled={editing} error={errors.currencyCode?.message} {...register('currencyCode')} />
      </div>

      <section className="prd-form__section">
        <h4 className="prd-form__title">Importe por período</h4>
        <div className="prd-form__grid">
          <Input
            label="Subtotal"
            required
            data-autofocus
            inputMode="decimal"
            suffix={currencyCode}
            placeholder="150.000"
            error={errors.subtotal?.message}
            {...register('subtotal', moneyRule(true))}
          />
          <div className="prd-form__tax">
            <Input label="IVA" inputMode="decimal" suffix={currencyCode} placeholder="0" error={errors.taxAmount?.message} {...register('taxAmount', moneyRule(false))} />
            <Button variant="secondary" size="sm" icon={Percent} onClick={applyVat} title={`IVA del ${VAT_PERCENT} %`}>
              {VAT_PERCENT}
            </Button>
          </div>
        </div>
        <p className="prd-muted">
          {total
            ? `El cliente paga ${formatMoney(total, currencyCode)} ${cycle.short}${cycle.months > 1 ? ` (equivale a ${formatMoney(divideByInteger(parsedSubtotal, cycle.months), currencyCode)} al mes sin IVA)` : ''}.`
            : 'Escribe el subtotal para ver el total por período.'}
        </p>
      </section>

      <Select
        label="Categoría de ingreso"
        required
        placeholder="Elige la categoría"
        options={categories}
        hint="Con ella se registran los cobros de las licencias."
        error={errors.categoryId?.message}
        {...register('categoryId', { required: 'Elige la categoría de ingreso' })}
      />
      <Textarea label="Notas" rows={2} error={errors.notes?.message} {...register('notes', { maxLength: { value: 500, message: 'Máximo 500 caracteres' } })} />

      <div className="prd-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={editing && !isDirty}>
          {editing ? 'Guardar cambios' : 'Agregar precio'}
        </Button>
      </div>
    </form>
  );
}

