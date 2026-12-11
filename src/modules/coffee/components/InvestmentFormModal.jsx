import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { createInvestment, updateInvestment } from '../../../api/coffee.api';
import { getAccountBalances } from '../../../api/finance.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { compareDecimal, subtractDecimal } from '../../../utils/decimal';
import { errorMessage } from '../../../utils/errors';
import { formatMoney, normalizeRateInput } from '../../../utils/format';
import { applyServerErrors, dirtyValues } from '../../../utils/forms';
import { parseMoneyInput } from '../../../utils/money-input';
import { moneyValidator } from '../../finance/finance-labels';
import { ACTIVITY_HINTS, ACTIVITY_TYPES, FUNDING_SOURCES, UNIT_OPTIONS } from '../coffee-labels';

const FIELDS = ['lotId', 'activityType', 'investmentDate', 'description', 'product', 'quantity', 'unit', 'fundingSource', 'financialAccountId', 'fundingNote', 'currencyCode', 'amount', 'exchangeRate', 'notes'];
const RATE_PATTERN = /^\d{1,12}([.,]\d{1,6})?$/;
const QUANTITY_PATTERN = /^\d{1,10}([.,]\d{1,3})?$/;

/**
 * Registrar una inversión en el café (Fase 34) o corregir lo descriptivo de
 * una ya registrada (el dinero no se edita: se anula y se registra de nuevo).
 *
 * state: null (cerrado) | { investment } (editar) | { lotId?, activityType? } (nueva, con valores sugeridos)
 * lookups: de /coffee/lookups (lots, accounts, currencies, baseCurrency)
 */
export function InvestmentFormModal({ state, lookups, onClose, onSaved }) {
  const editing = state?.investment ?? null;
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      size="lg"
      title={editing ? `Corregir ${editing.code}` : 'Registrar gasto o inversión'}
      description={editing ? 'Corrige la labor, el lote o el producto. El dinero no se edita: si el monto o el origen están mal, anula y registra de nuevo.' : 'Todo lo que se le echa al café: abono, limpias, fumigación… y de dónde salió la plata.'}
    >
      {state && lookups && <InvestmentForm key={editing?.id ?? 'new'} defaults={state} editing={editing} lookups={lookups} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function InvestmentForm({ defaults, editing, lookups, onCancel, onSaved }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const today = todayIn(me.company?.timezone);
  const accounts = lookups.accounts ?? [];
  const lots = lookups.lots ?? [];
  const [balances, setBalances] = useState(null);

  useEffect(() => {
    if (editing || accounts.length === 0) return undefined;
    let active = true;
    getAccountBalances({})
      .then((data) => active && setBalances(new Map(data.accounts.map((a) => [a.id, a.balance]))))
      .catch(() => active && setBalances(new Map()));
    return () => {
      active = false;
    };
  }, [editing, accounts.length]);

  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm({
    defaultValues: editing
      ? {
          activityType: editing.activityType,
          lotId: editing.lot?.id ?? '',
          description: editing.description,
          product: editing.product ?? '',
          quantity: editing.quantity ? String(Number(editing.quantity)).replace('.', ',') : '',
          unit: editing.unit ?? '',
          fundingNote: editing.fundingNote ?? '',
          notes: editing.notes ?? '',
        }
      : {
          activityType: defaults.activityType ?? 'fertilizer',
          lotId: defaults.lotId ?? (lots.length === 1 ? lots[0].id : ''),
          investmentDate: today,
          description: '',
          product: '',
          quantity: '',
          unit: '',
          fundingSource: accounts.length ? 'account' : 'own',
          financialAccountId: accounts[0]?.id ?? '',
          fundingNote: '',
          currencyCode: lookups.baseCurrency,
          amount: '',
          exchangeRate: '',
          notes: '',
        },
  });

  const [activityType, fundingSource, accountId, amount, currencyCode, quantity] = useWatch({
    control,
    name: ['activityType', 'fundingSource', 'financialAccountId', 'amount', 'currencyCode', 'quantity'],
  });
  const source = editing ? editing.fundingSource : fundingSource;
  const account = source === 'account' ? accounts.find((a) => a.id === accountId) : null;
  const currency = account?.currencyCode ?? currencyCode ?? lookups.baseCurrency;
  const foreign = !editing && currency !== lookups.baseCurrency;
  const balance = account ? balances?.get(account.id) ?? null : null;
  const parsedAmount = parseMoneyInput(amount);
  const remaining = balance !== null && parsedAmount ? subtractDecimal(balance, parsedAmount) : null;

  const pickActivity = (value) => setValue('activityType', value, { shouldDirty: true });
  const pickSource = (value) => setValue('fundingSource', value, { shouldDirty: true });

  const descriptive = (values) => ({
    lotId: values.lotId || null,
    activityType: values.activityType,
    description: values.description.trim(),
    product: values.product.trim() || null,
    quantity: values.quantity.trim() ? values.quantity.trim().replace(',', '.') : null,
    unit: values.quantity.trim() ? values.unit : null,
    fundingNote: values.fundingNote.trim() || null,
    notes: values.notes.trim() || null,
  });

  const onSubmit = async (values) => {
    try {
      if (editing) {
        const payload = descriptive(values);
        const changed = dirtyValues(dirtyFields, payload);
        // Cantidad y unidad viajan juntas.
        if ('quantity' in changed || 'unit' in changed) Object.assign(changed, { quantity: payload.quantity, unit: payload.unit });
        const saved = await updateInvestment(editing.id, changed);
        toast.success(`${saved.code} quedó corregida.`);
        onSaved(saved);
        return;
      }
      const saved = await createInvestment({
        ...descriptive(values),
        investmentDate: values.investmentDate,
        fundingSource: values.fundingSource,
        financialAccountId: values.fundingSource === 'account' ? values.financialAccountId : undefined,
        currencyCode: values.fundingSource === 'account' ? undefined : values.currencyCode,
        amount: parseMoneyInput(values.amount),
        exchangeRate: foreign && values.exchangeRate.trim() ? normalizeRateInput(values.exchangeRate) : undefined,
      });
      const warning = saved.warnings?.find((w) => w.code === 'NEGATIVE_BALANCE');
      if (warning) toast.warning(`La cuenta quedó en ${formatMoney(warning.balance, saved.currencyCode)}. Si la plata salió de otro lado, anula y elige ese origen.`, { title: `${saved.code} registrada` });
      else toast.success(`${saved.code}: ${formatMoney(saved.amount, saved.currencyCode)} en ${ACTIVITY_TYPES[saved.activityType].label.toLowerCase()}.`, { title: 'Inversión registrada' });
      onSaved(saved);
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      toast.error(errorMessage(error), { title: 'No se pudo guardar la inversión' });
    }
  };

  return (
    <form className="finance-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <fieldset className="coffee-picker">
        <legend className="coffee-picker__legend">¿Qué labor fue?</legend>
        <input type="hidden" {...register('activityType', { required: true })} />
        <div className="coffee-picker__options">
          {Object.entries(ACTIVITY_TYPES).map(([value, { label, icon: Icon, color }]) => (
            <button
              key={value}
              type="button"
              className={`coffee-picker__option${activityType === value ? ' coffee-picker__option--active' : ''}`}
              style={{ '--tone': color }}
              aria-pressed={activityType === value}
              onClick={() => pickActivity(value)}
            >
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="finance-form__grid">
        <Input
          label="¿Qué se hizo?"
          required
          placeholder={ACTIVITY_HINTS[activityType] ?? 'Describe la labor'}
          className="finance-form__full"
          data-autofocus
          error={errors.description?.message}
          {...register('description', { validate: (v) => (v.trim().length >= 2 && v.trim().length <= 300) || 'Entre 2 y 300 caracteres' })}
        />
        <Select
          label="Lote"
          options={[{ value: '', label: 'Toda la finca' }, ...lots.map((l) => ({ value: l.id, label: `${l.name} · ${l.trees.toLocaleString('es-CO')} árboles` }))]}
          hint="«Toda la finca» se reparte entre los lotes según sus árboles"
          error={errors.lotId?.message}
          {...register('lotId')}
        />
        {!editing && (
          <Input
            label="Fecha"
            type="date"
            required
            max={today}
            min={account?.openingDate}
            error={errors.investmentDate?.message}
            {...register('investmentDate', { required: 'Elige la fecha', validate: (v) => v <= today || 'No puede ser futura' })}
          />
        )}
        <Input
          label="Producto"
          placeholder={activityType === 'fertilizer' ? 'Producción 25-4-24' : activityType === 'pest_control' ? 'Insecticida para broca' : 'Opcional'}
          className={editing ? undefined : 'finance-form__full'}
          error={errors.product?.message}
          {...register('product', { maxLength: { value: 150, message: 'Máximo 150 caracteres' } })}
        />
        <Input
          label="Cantidad"
          inputMode="decimal"
          placeholder="5"
          error={errors.quantity?.message}
          {...register('quantity', { validate: (v) => !v.trim() || (QUANTITY_PATTERN.test(v.trim()) && Number(v.replace(',', '.')) > 0) || 'Escribe la cantidad, por ejemplo 5 o 2,5' })}
        />
        <Select
          label="Unidad"
          placeholder="Elige la unidad"
          options={UNIT_OPTIONS}
          error={errors.unit?.message}
          {...register('unit', { validate: (v) => !String(quantity ?? '').trim() || Boolean(v) || 'Elige la unidad de la cantidad' })}
        />
      </div>

      {editing ? (
        <dl className="finance-facts">
          <div>
            <dt>Monto</dt>
            <dd className="tabular-nums">{formatMoney(editing.amount, editing.currencyCode)}</dd>
          </div>
          <div>
            <dt>Salió de</dt>
            <dd>{FUNDING_SOURCES[editing.fundingSource].label}{editing.account ? ` · ${editing.account.name}` : ''}</dd>
          </div>
        </dl>
      ) : (
        <fieldset className="coffee-picker">
          <legend className="coffee-picker__legend">¿De dónde salió la plata?</legend>
          <input type="hidden" {...register('fundingSource', { required: true })} />
          <div className="coffee-picker__options coffee-picker__options--funding">
            {Object.entries(FUNDING_SOURCES).map(([value, { label, icon: Icon }]) => {
              const disabled = value === 'account' && accounts.length === 0;
              return (
                <button
                  key={value}
                  type="button"
                  disabled={disabled}
                  className={`coffee-picker__option${fundingSource === value ? ' coffee-picker__option--active' : ''}`}
                  aria-pressed={fundingSource === value}
                  onClick={() => pickSource(value)}
                >
                  <Icon aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
          <p className="coffee-picker__hint">{FUNDING_SOURCES[fundingSource]?.hint}</p>
        </fieldset>
      )}

      <div className="finance-form__grid">
        {!editing && fundingSource === 'account' && (
          <Select
            label="Sale de la cuenta"
            required
            options={accounts.map((a) => ({ value: a.id, label: `${a.name} · ${a.currencyCode}` }))}
            hint={balance !== null && account ? `Saldo hoy: ${formatMoney(balance, account.currencyCode)}` : undefined}
            error={errors.financialAccountId?.message}
            {...register('financialAccountId', { validate: (v) => fundingSource !== 'account' || Boolean(v) || 'Elige la cuenta' })}
          />
        )}
        {!editing && fundingSource !== 'account' && (lookups.currencies?.length ?? 0) > 1 && (
          <Select label="Moneda" options={lookups.currencies.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))} {...register('currencyCode')} />
        )}
        {!editing && (
          <Input
            label={`Monto (${currency})`}
            required
            inputMode="decimal"
            placeholder="350.000"
            error={errors.amount?.message}
            hint={remaining !== null ? `Quedarán ${formatMoney(remaining, account.currencyCode)} en la cuenta` : undefined}
            {...register('amount', { validate: moneyValidator(parseMoneyInput, { required: true, positive: true }) })}
          />
        )}
        {(editing ? editing.fundingSource !== 'account' : fundingSource !== 'account') && (
          <Input
            label={source === 'loan' ? '¿De quién es el préstamo?' : 'Detalle del origen'}
            required={source === 'loan'}
            placeholder={source === 'loan' ? 'Préstamo de mi primo' : 'Opcional'}
            error={errors.fundingNote?.message}
            {...register('fundingNote', {
              validate: (v) => (source === 'loan' && !v.trim() ? 'Escribe de quién es el préstamo' : v.length <= 200 || 'Máximo 200 caracteres'),
            })}
          />
        )}
        {foreign && (
          <Input
            label={`Tasa ${currency} → ${lookups.baseCurrency}`}
            inputMode="decimal"
            placeholder="Si la dejas vacía, se usa la tasa registrada"
            error={errors.exchangeRate?.message}
            {...register('exchangeRate', { validate: (v) => !v.trim() || RATE_PATTERN.test(v.trim()) || 'Escribe la tasa con máximo 6 decimales' })}
          />
        )}
        <Textarea label="Notas" rows={2} className="finance-form__full" error={errors.notes?.message} {...register('notes', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })} />
      </div>

      {remaining !== null && compareDecimal(remaining, '0') < 0 && (
        <Alert tone="warning" title="La cuenta quedará en negativo">
          Se puede registrar igual. Si la plata no salió de esa cuenta, elige el origen correcto.
        </Alert>
      )}
      <div className="finance-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {editing ? 'Guardar corrección' : 'Registrar gasto o inversión'}
        </Button>
      </div>
    </form>
  );
}
