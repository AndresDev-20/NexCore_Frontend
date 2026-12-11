import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { createPayroll } from '../../../api/coffee.api';
import { getAccountBalances } from '../../../api/finance.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { addDecimal, compareDecimal, subtractDecimal } from '../../../utils/decimal';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { applyServerErrors } from '../../../utils/forms';
import { PAYROLL_FUNDING, kilosText } from '../coffee-labels';

const FIELDS = ['payDate', 'fundingSource', 'financialAccountId', 'fundingNote', 'notes', 'pickerIds'];

/**
 * Pagar la semana a los recolectores (Fase 35): lo que se le debe a cada uno
 * (todos o los elegidos) y de dónde sale la plata.
 * week: la respuesta de /coffee/harvest/week.
 */
export function PayrollFormModal({ open, week, lookups, today, onClose, onSaved }) {
  return (
    <Modal open={open} onClose={onClose} size="lg" title="Pagar la semana" description={week ? `Del ${formatDateOnly(week.weekStart)} al ${formatDateOnly(week.weekEnd)}: se pagan los pesajes que están por pagar.` : ''}>
      {open && week && lookups && <PayrollForm week={week} lookups={lookups} today={today} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function PayrollForm({ week, lookups, today, onCancel, onSaved }) {
  const toast = useToast();
  const accounts = (lookups.accounts ?? []).filter((a) => a.currencyCode === lookups.baseCurrency);
  const owed = week.pickers.filter((r) => r.unpaidAmount !== '0.00');
  const [selected, setSelected] = useState(() => new Set(owed.map((r) => r.picker.id)));
  const [balances, setBalances] = useState(null);
  const currency = week.baseCurrency;

  useEffect(() => {
    if (accounts.length === 0) return undefined;
    let active = true;
    getAccountBalances({})
      .then((data) => active && setBalances(new Map(data.accounts.map((a) => [a.id, a.balance]))))
      .catch(() => active && setBalances(new Map()));
    return () => {
      active = false;
    };
  }, [accounts.length]);

  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      payDate: week.weekEnd < today ? week.weekEnd : today,
      fundingSource: accounts.length ? 'account' : 'own',
      financialAccountId: accounts[0]?.id ?? '',
      fundingNote: '',
      notes: '',
    },
  });
  const [fundingSource, accountId] = useWatch({ control, name: ['fundingSource', 'financialAccountId'] });

  const chosen = owed.filter((r) => selected.has(r.picker.id));
  const total = chosen.reduce((acc, r) => addDecimal(acc, r.unpaidAmount), '0.00');
  const kilos = chosen.reduce((acc, r) => addDecimal(acc, r.unpaidKilos), '0.00');
  const account = fundingSource === 'account' ? accounts.find((a) => a.id === accountId) : null;
  const balance = account ? balances?.get(account.id) ?? null : null;
  const remaining = balance !== null ? subtractDecimal(balance, total) : null;

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const onSubmit = async (values) => {
    if (chosen.length === 0) {
      toast.error('Elige al menos un recolector');
      return;
    }
    try {
      const saved = await createPayroll({
        weekStart: week.weekStart,
        pickerIds: chosen.length === owed.length ? undefined : chosen.map((r) => r.picker.id),
        payDate: values.payDate,
        fundingSource: values.fundingSource,
        financialAccountId: values.fundingSource === 'account' ? values.financialAccountId : undefined,
        fundingNote: values.fundingSource === 'account' ? undefined : values.fundingNote.trim() || undefined,
        notes: values.notes.trim() || undefined,
      });
      const warning = saved.warnings?.find((w) => w.code === 'NEGATIVE_BALANCE');
      if (warning) toast.warning(`La cuenta quedó en ${formatMoney(warning.balance, saved.currencyCode)}.`, { title: `${saved.code} registrado` });
      else toast.success(`${saved.code}: ${formatMoney(saved.amount, saved.currencyCode)} a ${saved.pickers} recolector${saved.pickers === 1 ? '' : 'es'}.`, { title: 'Semana pagada' });
      onSaved(saved);
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      toast.error(errorMessage(error), { title: 'No se pudo registrar el pago' });
    }
  };

  return (
    <form className="finance-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <fieldset className="coffee-pay-list">
        <legend className="coffee-picker__legend">¿A quién se le paga?</legend>
        {owed.map((r) => (
          <label key={r.picker.id} className="coffee-pay-list__row">
            <input type="checkbox" checked={selected.has(r.picker.id)} onChange={() => toggle(r.picker.id)} />
            <span className="coffee-pay-list__name">{r.picker.name}</span>
            <span className="tabular-nums coffee-muted">{kilosText(r.unpaidKilos)}</span>
            <strong className="tabular-nums">{formatMoney(r.unpaidAmount, currency)}</strong>
          </label>
        ))}
        <div className="coffee-pay-list__total">
          <span>Total</span>
          <span className="tabular-nums">{kilosText(kilos)}</span>
          <strong className="tabular-nums">{formatMoney(total, currency)}</strong>
        </div>
      </fieldset>

      <fieldset className="coffee-picker">
        <legend className="coffee-picker__legend">¿De dónde sale la plata?</legend>
        <input type="hidden" {...register('fundingSource', { required: true })} />
        <div className="coffee-picker__options coffee-picker__options--funding">
          {Object.entries(PAYROLL_FUNDING).map(([value, { label, icon: Icon }]) => (
            <button
              key={value}
              type="button"
              disabled={value === 'account' && accounts.length === 0}
              className={`coffee-picker__option${fundingSource === value ? ' coffee-picker__option--active' : ''}`}
              aria-pressed={fundingSource === value}
              onClick={() => setValue('fundingSource', value, { shouldDirty: true })}
            >
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
        <p className="coffee-picker__hint">{PAYROLL_FUNDING[fundingSource]?.hint}</p>
      </fieldset>

      <div className="finance-form__grid">
        <Input label="Fecha del pago" type="date" required max={today} min={account?.openingDate} error={errors.payDate?.message} {...register('payDate', { required: 'Elige la fecha', validate: (v) => v <= today || 'No puede ser futura' })} />
        {fundingSource === 'account' ? (
          <Select
            label="Sale de la cuenta"
            required
            options={accounts.map((a) => ({ value: a.id, label: a.name }))}
            hint={balance !== null && account ? `Saldo hoy: ${formatMoney(balance, currency)}` : undefined}
            error={errors.financialAccountId?.message}
            {...register('financialAccountId', { validate: (v) => fundingSource !== 'account' || Boolean(v) || 'Elige la cuenta' })}
          />
        ) : (
          <Input
            label={fundingSource === 'loan' ? '¿De quién es el préstamo?' : 'Detalle del origen'}
            required={fundingSource === 'loan'}
            placeholder={fundingSource === 'loan' ? 'Préstamo de mi primo' : 'Opcional'}
            error={errors.fundingNote?.message}
            {...register('fundingNote', { validate: (v) => (fundingSource === 'loan' && !v.trim() ? 'Escribe de quién es el préstamo' : v.length <= 200 || 'Máximo 200 caracteres') })}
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
        <Button type="submit" loading={isSubmitting} disabled={chosen.length === 0}>
          Pagar {formatMoney(total, currency)}
        </Button>
      </div>
    </form>
  );
}
