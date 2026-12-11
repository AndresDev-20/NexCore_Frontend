import { useForm, useWatch } from 'react-hook-form';
import { createCoffeeSale } from '../../../api/coffee.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { compareDecimal, subtractDecimal } from '../../../utils/decimal';
import { errorMessage } from '../../../utils/errors';
import { formatMoney } from '../../../utils/format';
import { applyServerErrors } from '../../../utils/forms';
import { parseMoneyInput } from '../../../utils/money-input';
import { moneyValidator } from '../../finance/finance-labels';
import { PRICE_UNIT_OPTIONS, SALE_DESTINATIONS, SALE_UNIT_OPTIONS, arrobasText, kilosText, saleAmounts } from '../coffee-labels';

const FIELDS = ['saleDate', 'buyer', 'quantity', 'quantityUnit', 'priceUnit', 'unitPrice', 'deductions', 'deductionNote', 'destination', 'financialAccountId', 'destinationNote', 'notes'];

/** Venta de café pergamino seco (Fase 35) por kilo, arroba o carga. */
export function SaleFormModal({ open, stock, lookups, today, onClose, onSaved }) {
  return (
    <Modal open={open} onClose={onClose} size="lg" title="Registrar venta" description={stock ? `En bodega hay ${arrobasText(stock.arrobas)} (${kilosText(stock.kilos)}).` : ''}>
      {open && lookups && <SaleForm stock={stock} lookups={lookups} today={today} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function SaleForm({ stock, lookups, today, onCancel, onSaved }) {
  const toast = useToast();
  const accounts = (lookups.accounts ?? []).filter((a) => a.currencyCode === lookups.baseCurrency);
  const currency = lookups.baseCurrency;
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      saleDate: today,
      buyer: '',
      quantity: '',
      quantityUnit: 'arroba',
      priceUnit: 'arroba',
      unitPrice: '',
      deductions: '',
      deductionNote: '',
      destination: accounts.length ? 'account' : 'cash',
      financialAccountId: accounts[0]?.id ?? '',
      destinationNote: '',
      notes: '',
    },
  });
  const [quantity, quantityUnit, priceUnit, unitPrice, deductions, destination] = useWatch({
    control,
    name: ['quantity', 'quantityUnit', 'priceUnit', 'unitPrice', 'deductions', 'destination'],
  });
  const amounts = saleAmounts({ quantity: parseMoneyInput(quantity), quantityUnit, priceUnit, unitPrice: parseMoneyInput(unitPrice) });
  const discount = parseMoneyInput(deductions) || '0';
  const net = amounts && discount !== null ? subtractDecimal(amounts.gross, discount) : null;
  const tooMuch = amounts && stock && compareDecimal(amounts.kilos, stock.kilos, 3) > 0;

  const onSubmit = async (values) => {
    try {
      const saved = await createCoffeeSale({
        saleDate: values.saleDate,
        buyer: values.buyer.trim(),
        quantity: parseMoneyInput(values.quantity),
        quantityUnit: values.quantityUnit,
        priceUnit: values.priceUnit,
        unitPrice: parseMoneyInput(values.unitPrice),
        deductions: parseMoneyInput(values.deductions) || undefined,
        deductionNote: values.deductionNote.trim() || undefined,
        destination: values.destination,
        financialAccountId: values.destination === 'account' ? values.financialAccountId : undefined,
        destinationNote: values.destination === 'account' ? undefined : values.destinationNote.trim() || undefined,
        notes: values.notes.trim() || undefined,
      });
      toast.success(`${saved.code}: ${arrobasText(saved.arrobas)} por ${formatMoney(saved.amount, saved.currencyCode)}.`, { title: 'Venta registrada' });
      onSaved(saved);
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      toast.error(errorMessage(error), { title: 'No se pudo registrar la venta' });
    }
  };

  return (
    <form className="finance-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="finance-form__grid">
        <Input label="Comprador" required placeholder="Cooperativa de caficultores" data-autofocus className="finance-form__full" error={errors.buyer?.message} {...register('buyer', { validate: (v) => (v.trim().length >= 2 && v.trim().length <= 150) || 'Entre 2 y 150 caracteres' })} />
        <Input
          label="Cantidad"
          required
          inputMode="decimal"
          placeholder="10"
          hint={amounts ? kilosText(amounts.kilos, 3) : undefined}
          error={errors.quantity?.message}
          {...register('quantity', { validate: moneyValidator(parseMoneyInput, { required: true, positive: true }) })}
        />
        <Select label="En" options={SALE_UNIT_OPTIONS} {...register('quantityUnit')} />
        <Input
          label={`Precio (${currency})`}
          required
          inputMode="decimal"
          placeholder={priceUnit === 'carga' ? '2.000.000' : priceUnit === 'arroba' ? '200.000' : '16.000'}
          error={errors.unitPrice?.message}
          {...register('unitPrice', { validate: moneyValidator(parseMoneyInput, { required: true, positive: true }) })}
        />
        <Select label="Por" options={PRICE_UNIT_OPTIONS} {...register('priceUnit')} />
        <Input label="Descuentos del comprador" inputMode="decimal" placeholder="0" error={errors.deductions?.message} {...register('deductions', { validate: moneyValidator(parseMoneyInput, {}) })} />
        <Input label="Motivo del descuento" placeholder="Humedad, broca, calidad…" error={errors.deductionNote?.message} {...register('deductionNote', { maxLength: { value: 200, message: 'Máximo 200 caracteres' } })} />
        <Input label="Fecha" type="date" required max={today} error={errors.saleDate?.message} {...register('saleDate', { required: 'Elige la fecha', validate: (v) => v <= today || 'No puede ser futura' })} />
      </div>

      <dl className="finance-facts">
        <div>
          <dt>Valor de la venta</dt>
          <dd className="tabular-nums">{amounts ? formatMoney(amounts.gross, currency) : '—'}</dd>
        </div>
        <div>
          <dt>Neto que entra</dt>
          <dd className="tabular-nums">
            <strong>{net ? formatMoney(net, currency) : '—'}</strong>
          </dd>
        </div>
      </dl>

      <fieldset className="coffee-picker">
        <legend className="coffee-picker__legend">¿A dónde entra la plata?</legend>
        <input type="hidden" {...register('destination', { required: true })} />
        <div className="coffee-picker__options coffee-picker__options--funding">
          {Object.entries(SALE_DESTINATIONS).map(([value, { label, icon: Icon }]) => (
            <button
              key={value}
              type="button"
              disabled={value === 'account' && accounts.length === 0}
              className={`coffee-picker__option${destination === value ? ' coffee-picker__option--active' : ''}`}
              aria-pressed={destination === value}
              onClick={() => setValue('destination', value, { shouldDirty: true })}
            >
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
        <p className="coffee-picker__hint">{SALE_DESTINATIONS[destination]?.hint}</p>
      </fieldset>

      <div className="finance-form__grid">
        {destination === 'account' ? (
          <Select
            label="Entra a la cuenta"
            required
            options={accounts.map((a) => ({ value: a.id, label: a.name }))}
            error={errors.financialAccountId?.message}
            {...register('financialAccountId', { validate: (v) => destination !== 'account' || Boolean(v) || 'Elige la cuenta' })}
          />
        ) : (
          <Input label="Detalle" placeholder="Opcional" error={errors.destinationNote?.message} {...register('destinationNote', { maxLength: { value: 200, message: 'Máximo 200 caracteres' } })} />
        )}
        <Textarea label="Notas" rows={2} className="finance-form__full" error={errors.notes?.message} {...register('notes', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })} />
      </div>

      {tooMuch && (
        <Alert tone="warning" title="No hay tanto café en bodega">
          Esta venta necesita {kilosText(amounts.kilos, 3)} y en bodega hay {kilosText(stock.kilos, 3)}. Registra primero la entrada a bodega.
        </Alert>
      )}
      {net && compareDecimal(net, '0') <= 0 && (
        <Alert tone="warning" title="Los descuentos no pueden ser iguales o mayores que el valor de la venta" />
      )}
      <div className="finance-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={Boolean(tooMuch)}>
          Registrar venta
        </Button>
      </div>
    </form>
  );
}
