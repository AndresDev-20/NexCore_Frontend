import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { createWithdrawal, getAccountBalances } from '../../../api/finance.api';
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
import { applyServerErrors } from '../../../utils/forms';
import { parseMoneyInput } from '../../../utils/money-input';
import { categoryOptions, moneyValidator } from '../finance-labels';

const FIELDS = ['financialAccountId', 'categoryId', 'withdrawalDate', 'amount', 'description', 'notes', 'exchangeRate'];
const RATE_PATTERN = /^\d{1,12}([.,]\d{1,6})?$/;

/**
 * Registrar un gasto personal: retiro del dueño (Fase 31, finance.personal).
 * Baja el saldo de la cuenta, no la utilidad. lookups: de /lookups/finance
 * (accounts, personalCategories, baseCurrency).
 */
export function PersonalExpenseModal({ open, lookups, onClose, onSaved }) {
  return (
    <Modal open={open} onClose={onClose} title="Registrar gasto personal" description="Dinero que sacaste de una cuenta para ti (la moto, el transporte, la comida). Baja el saldo de la cuenta, pero no la utilidad de Nexoon.">
      {open && lookups && <PersonalExpenseForm lookups={lookups} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function PersonalExpenseForm({ lookups, onCancel, onSaved }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const today = todayIn(me.company?.timezone);
  const accounts = lookups.accounts ?? [];
  const categories = lookups.personalCategories ?? [];
  const [balances, setBalances] = useState(null);

  // Saldo de cada cuenta hoy, para mostrar cuánto queda.
  useEffect(() => {
    let active = true;
    getAccountBalances({})
      .then((data) => active && setBalances(new Map(data.accounts.map((a) => [a.id, a.balance]))))
      .catch(() => active && setBalances(new Map()));
    return () => {
      active = false;
    };
  }, []);

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      financialAccountId: accounts.find((a) => a.type === 'cash')?.id ?? accounts[0]?.id ?? '',
      categoryId: '',
      withdrawalDate: today,
      amount: '',
      description: '',
      notes: '',
      exchangeRate: '',
    },
  });

  const [accountId, amount] = useWatch({ control, name: ['financialAccountId', 'amount'] });
  const account = accounts.find((a) => a.id === accountId);
  const foreign = Boolean(account && lookups.baseCurrency && account.currencyCode !== lookups.baseCurrency);
  const balance = balances?.get(accountId) ?? null;
  const parsedAmount = parseMoneyInput(amount);
  const remaining = balance !== null && parsedAmount ? subtractDecimal(balance, parsedAmount) : null;

  const onSubmit = async (values) => {
    try {
      const saved = await createWithdrawal({
        financialAccountId: values.financialAccountId,
        categoryId: values.categoryId,
        withdrawalDate: values.withdrawalDate,
        amount: parseMoneyInput(values.amount),
        description: values.description.trim(),
        notes: values.notes.trim() || undefined,
        exchangeRate: foreign && values.exchangeRate.trim() ? normalizeRateInput(values.exchangeRate) : undefined,
      });
      const warning = saved.warnings?.find((w) => w.code === 'NEGATIVE_BALANCE');
      if (warning) toast.warning(`La cuenta quedó en ${formatMoney(warning.balance, saved.currencyCode)}. Si el dinero salió de otra fuente, regístrala.`, { title: `${saved.code} registrado` });
      else toast.success(`${saved.code}: ${formatMoney(saved.amount, saved.currencyCode)} en ${saved.category.name}.`, { title: 'Gasto personal registrado' });
      onSaved(saved);
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      toast.error(errorMessage(error), { title: 'No se pudo registrar el gasto' });
    }
  };

  if (accounts.length === 0) {
    return (
      <Alert tone="info" title="Primero crea una cuenta">
        Registra en Finanzas → Cuentas de dónde sale el dinero (Efectivo, Nequi, banco…).
      </Alert>
    );
  }

  return (
    <form className="finance-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="finance-form__grid">
        <Select
          label="Sale de la cuenta"
          required
          options={accounts.map((a) => ({ value: a.id, label: `${a.name} · ${a.currencyCode}` }))}
          hint={balance !== null && account ? `Saldo hoy: ${formatMoney(balance, account.currencyCode)}` : undefined}
          error={errors.financialAccountId?.message}
          {...register('financialAccountId', { required: 'Elige la cuenta' })}
        />
        <Input
          label="Fecha"
          type="date"
          required
          max={today}
          min={account?.openingDate}
          hint={account?.openingDate ? 'No puede ser anterior a la apertura de la cuenta.' : undefined}
          error={errors.withdrawalDate?.message}
          {...register('withdrawalDate', { required: 'Elige la fecha', validate: (v) => v <= today || 'No puede ser futura' })}
        />
        <Input
          label={`Monto${account ? ` (${account.currencyCode})` : ''}`}
          required
          inputMode="decimal"
          placeholder="500.000"
          data-autofocus
          error={errors.amount?.message}
          hint={remaining !== null ? `Quedarán ${formatMoney(remaining, account.currencyCode)} en la cuenta` : undefined}
          {...register('amount', { validate: moneyValidator(parseMoneyInput, { required: true, positive: true }) })}
        />
        <Select
          label="Categoría"
          required
          placeholder="Elige la categoría"
          options={categoryOptions(categories)}
          error={errors.categoryId?.message}
          {...register('categoryId', { required: 'Elige la categoría' })}
        />
        <Input
          label="¿En qué se gastó?"
          required
          placeholder="Coraza de la moto"
          className="finance-form__full"
          error={errors.description?.message}
          {...register('description', { validate: (v) => (v.trim().length >= 2 && v.trim().length <= 300) || 'Entre 2 y 300 caracteres' })}
        />
        {foreign && (
          <Input
            label={`Tasa ${account.currencyCode} → ${lookups.baseCurrency}`}
            inputMode="decimal"
            placeholder="Si la dejas vacía, se usa la tasa registrada"
            className="finance-form__full"
            error={errors.exchangeRate?.message}
            {...register('exchangeRate', { validate: (v) => !v.trim() || RATE_PATTERN.test(v.trim()) || 'Escribe la tasa con máximo 6 decimales' })}
          />
        )}
        <Textarea label="Notas" rows={2} className="finance-form__full" error={errors.notes?.message} {...register('notes', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })} />
      </div>
      {remaining !== null && compareDecimal(remaining, '0') < 0 && (
        <Alert tone="warning" title="La cuenta quedará en negativo">
          Se puede registrar igual. Si el dinero salió de otra cuenta o de un ingreso que no está en NexCore, regístralo para que los saldos cuadren.
        </Alert>
      )}
      <div className="finance-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting}>
          Registrar gasto
        </Button>
      </div>
    </form>
  );
}
