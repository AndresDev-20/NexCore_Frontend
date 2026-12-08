import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { createPayment, updatePayment } from '../../../api/finance.api';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { compareDecimal, isDecimal, subtractDecimal } from '../../../utils/decimal';
import { errorMessage } from '../../../utils/errors';
import { formatMoney, formatNumber, normalizeRateInput } from '../../../utils/format';
import { parseMoneyInput } from '../../../utils/money-input';
import { PAYMENT_DIRECTIONS } from '../finance-documents';
import { moneyValidator } from '../finance-labels';
import { summarize, toAllocations } from '../allocation-utils';
import { AllocationEditor } from './AllocationEditor';

/**
 * Registrar o editar (borrador) un recibo o un egreso.
 * state: { mode: 'create', direction, partyId?, document? } — `document`: abrir
 *          desde la ficha de una cuenta por cobrar/pagar con su saldo propuesto.
 *      | { mode: 'edit', payment }
 * onSaved(payment)
 */
export function PaymentFormModal({ state, lookups, onClose, onSaved }) {
  const direction = state?.payment?.direction ?? state?.direction;
  const config = direction ? PAYMENT_DIRECTIONS[direction] : null;
  return (
    <Modal
      open={Boolean(state && lookups)}
      onClose={onClose}
      size="lg"
      title={state?.mode === 'edit' ? `Editar ${config.label.toLowerCase()} en borrador` : config?.newLabel}
      description={
        direction === 'incoming'
          ? 'Dinero que entró de un cliente. Repártelo entre sus cuentas por cobrar; lo que sobre queda como saldo a favor.'
          : 'Dinero que salió hacia un proveedor. Repártelo entre sus cuentas por pagar; lo que sobre queda como saldo a favor.'
      }
    >
      {state && lookups && <PaymentForm key={state.payment?.id ?? `${direction}-${state.document?.id ?? 'new'}`} state={state} config={config} lookups={lookups} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

const amountText = (value) => (value ? formatNumber(value, { minimumFractionDigits: 0, maximumFractionDigits: 2 }) : '');

/** Las aplicaciones de un borrador → estado del editor. */
function editorFromAllocations(allocations = []) {
  const value = {};
  for (const a of allocations) {
    const id = a.document?.id;
    if (!id) continue;
    const current = value[id] ?? { cash: '', rate: '', withholding: false, withholdingType: 'income_tax', withholdingAmount: '' };
    if (a.kind === 'withholding') Object.assign(current, { withholding: true, withholdingType: a.withholdingType, withholdingAmount: amountText(a.amount) });
    else Object.assign(current, { cash: amountText(a.amount), rate: compareDecimal(a.exchangeRate, '1', 6) === 0 ? '' : a.exchangeRate });
    value[id] = current;
  }
  return value;
}

function PaymentForm({ state, config, lookups, onCancel, onSaved }) {
  const { user: me, can } = useAuth();
  const toast = useToast();
  const today = todayIn(me.company?.timezone);
  const payment = state.payment;
  const preset = state.document;
  const canConfirm = can('finance.approve') && !payment;
  // Qué botón se usó: lo dice el propio botón al enviar (event.submitter); el estado solo muestra el spinner.
  const [intent, setIntent] = useState('draft');
  const base = lookups.baseCurrency;
  const accounts = lookups.accounts ?? [];

  // Cuenta sugerida: la de la moneda del documento, si no la moneda base.
  const suggestedAccount =
    payment?.account?.id ??
    accounts.find((a) => a.currencyCode === preset?.currencyCode)?.id ??
    accounts.find((a) => a.currencyCode === base)?.id ??
    accounts[0]?.id ??
    '';
  const sameCurrencyPreset = preset && accounts.find((a) => a.id === suggestedAccount)?.currencyCode === preset.currencyCode;

  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    getFieldState,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      partyId: payment ? (payment.client ?? payment.vendor)?.id : state.partyId ?? preset?.[config.partyAs]?.id ?? '',
      financialAccountId: suggestedAccount,
      paymentDate: payment?.paymentDate ?? today,
      amount: payment ? amountText(payment.amount) : sameCurrencyPreset ? amountText(preset.balance) : '',
      paymentMethodId: payment?.paymentMethod?.id ?? '',
      reference: payment?.reference ?? '',
      notes: payment?.notes ?? '',
      exchangeRate: '',
    },
  });

  const [allocations, setAllocations] = useState(() =>
    payment
      ? editorFromAllocations(payment.allocations)
      : preset
        ? { [preset.id]: { cash: amountText(preset.balance), rate: '', withholding: false, withholdingType: 'income_tax', withholdingAmount: '' } }
        : {}
  );
  const [docs, setDocs] = useState([]);
  const [partyId, accountId, amount] = useWatch({ control, name: ['partyId', 'financialAccountId', 'amount'] });
  const account = accounts.find((a) => a.id === accountId) ?? payment?.account;
  const currency = account?.currencyCode ?? base;
  const parsedAmount = parseMoneyInput(amount);
  const amountOk = isDecimal(parsedAmount) && compareDecimal(parsedAmount, '0') > 0;
  const { cashTotal, invalid } = summarize(allocations, docs, currency);
  const unapplied = amountOk ? subtractDecimal(parsedAmount, cashTotal) : null;
  const overApplied = unapplied !== null && compareDecimal(unapplied, '0') < 0;

  const parties = (lookups[config.partyLookup] ?? []).filter((p) => !p.isArchived || p.id === partyId);

  // El monto sugerido desde el documento solo vale en su misma moneda: si se elige
  // una cuenta en otra moneda (y nadie lo escribió a mano) se vacía para escribir lo que llegó.
  const onAccountChange = (event) => {
    if (!preset || getFieldState('amount').isDirty) return;
    const next = accounts.find((a) => a.id === event.target.value);
    setValue('amount', next?.currencyCode === preset.currencyCode ? amountText(preset.balance) : '');
  };
  const accountOptions = accounts.map((a) => ({ value: a.id, label: `${a.name} · ${a.currencyCode}` }));
  if (payment?.account && !accounts.some((a) => a.id === payment.account.id)) accountOptions.push({ value: payment.account.id, label: `${payment.account.name} (desactivada)` });

  const onSubmit = async (values, event) => {
    const confirmNow = event?.nativeEvent?.submitter?.value === 'confirm';
    if (invalid || overApplied) return;
    try {
      const body = {
        [config.partyField]: values.partyId,
        financialAccountId: values.financialAccountId,
        paymentDate: values.paymentDate,
        amount: parseMoneyInput(values.amount),
        paymentMethodId: values.paymentMethodId || null,
        reference: values.reference.trim() || null,
        notes: values.notes.trim() || null,
        allocations: toAllocations(allocations, docs, currency),
      };
      let saved;
      if (payment) {
        saved = await updatePayment(payment.id, body);
        toast.success('El borrador se actualizó.');
      } else {
        body.direction = config.direction;
        if (confirmNow) {
          body.confirm = true;
          if (currency !== base && values.exchangeRate.trim()) body.exchangeRate = normalizeRateInput(values.exchangeRate);
        }
        saved = await createPayment(body);
        toast.success(confirmNow ? `${saved.code} quedó confirmado y aplicado.` : 'Se guardó el borrador: se aplicará a los documentos cuando se confirme.');
      }
      onSaved(saved);
    } catch (error) {
      const fieldMap = { [config.partyField]: 'partyId', financialAccountId: 'financialAccountId', paymentDate: 'paymentDate', amount: 'amount', paymentMethodId: 'paymentMethodId', reference: 'reference', exchangeRate: 'exchangeRate' };
      const detail = error?.details?.[0];
      if (detail && fieldMap[detail.field]) {
        setError(fieldMap[detail.field], { type: 'server', message: detail.message }, { shouldFocus: true });
        return;
      }
      // Errores de una aplicación (allocations[0].amount…): se muestran como aviso con su texto.
      toast.error(detail?.message ?? errorMessage(error), { title: confirmNow ? 'No se pudo confirmar' : 'No se pudo guardar' });
    }
  };

  return (
    <form className="finance-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="finance-form__grid">
        <Select
          label={config.partyLabel}
          required
          options={[{ value: '', label: config.partyPlaceholder }, ...parties.map((p) => ({ value: p.id, label: p.isArchived ? `${p.name} (archivado)` : p.name }))]}
          error={errors.partyId?.message}
          {...register('partyId', { required: config.partyPlaceholder, onChange: () => setAllocations({}) })}
        />
        <Select
          label={config.direction === 'incoming' ? 'Entró a la cuenta' : 'Salió de la cuenta'}
          required
          options={accountOptions}
          error={errors.financialAccountId?.message}
          {...register('financialAccountId', { required: 'Elige la cuenta', onChange: onAccountChange })}
        />
        <Input
          label="Monto"
          required
          data-autofocus
          inputMode="decimal"
          suffix={currency}
          placeholder="0"
          hint="Lo que realmente se movió en la cuenta."
          error={errors.amount?.message}
          {...register('amount', { validate: moneyValidator(parseMoneyInput, { required: true, positive: true }) })}
        />
        <Input
          label="Fecha"
          type="date"
          max={today}
          min={account?.openingDate}
          error={errors.paymentDate?.message}
          {...register('paymentDate', { required: 'Elige la fecha', validate: (v) => v <= today || 'No puede ser futura' })}
        />
        <Select
          label="Método de pago"
          options={[{ value: '', label: 'Sin especificar' }, ...(lookups.paymentMethods ?? []).map((m) => ({ value: m.id, label: m.name }))]}
          error={errors.paymentMethodId?.message}
          {...register('paymentMethodId')}
        />
        <Input
          label="Referencia"
          placeholder="N.º de transacción o comprobante"
          error={errors.reference?.message}
          {...register('reference', { maxLength: { value: 100, message: 'Máximo 100 caracteres' } })}
        />
      </div>

      <section className="finance-form__section">
        <h4 className="finance-form__title">Aplicación</h4>
        <AllocationEditor
          direction={config.direction}
          partyId={partyId}
          paymentCurrency={currency}
          available={amountOk ? parsedAmount : null}
          value={allocations}
          onChange={setAllocations}
          onDocuments={setDocs}
        />
        <div className={`finance-alloc__summary${overApplied ? ' finance-alloc__summary--error' : ''}`} aria-live="polite">
          <span>
            Monto <strong className="tabular-nums">{amountOk ? formatMoney(parsedAmount, currency) : '—'}</strong>
          </span>
          <span>
            Aplicado <strong className="tabular-nums">{formatMoney(cashTotal, currency)}</strong>
          </span>
          <span>
            {overApplied ? 'Excede el monto en' : 'Saldo a favor'}{' '}
            <strong className="tabular-nums">{unapplied === null ? '—' : formatMoney(overApplied ? subtractDecimal(cashTotal, parsedAmount) : unapplied, currency)}</strong>
          </span>
        </div>
      </section>

      {canConfirm && currency !== base && (
        <Input
          label={`Tasa ${currency} → ${base} (para confirmar)`}
          inputMode="decimal"
          placeholder="Vacía: se usa la registrada del día del pago"
          error={errors.exchangeRate?.message}
          {...register('exchangeRate', { validate: (v) => !v.trim() || /^\d{1,12}([.,]\d{1,6})?$/.test(v.trim()) || 'Escribe la tasa con máximo 6 decimales' })}
        />
      )}

      <Textarea label="Notas" rows={2} error={errors.notes?.message} {...register('notes', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })} />

      <div className="finance-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button
          type="submit"
          variant={canConfirm ? 'secondary' : 'primary'}
          value="draft"
          loading={isSubmitting && intent === 'draft'}
          disabled={isSubmitting || invalid || overApplied}
          onClick={() => setIntent('draft')}
        >
          {payment ? 'Guardar cambios' : 'Guardar borrador'}
        </Button>
        {canConfirm && (
          <Button
            type="submit"
            value="confirm"
            loading={isSubmitting && intent === 'confirm'}
            disabled={isSubmitting || invalid || overApplied}
            onClick={() => setIntent('confirm')}
          >
            Guardar y confirmar
          </Button>
        )}
      </div>
    </form>
  );
}
