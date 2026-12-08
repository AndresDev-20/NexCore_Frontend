import { Info } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { createFinancialAccount, updateFinancialAccount } from '../../../api/finance.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { Switch } from '../../../components/Switch/Switch';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatMoney, formatNumber } from '../../../utils/format';
import { applyServerErrors } from '../../../utils/forms';
import { parseMoneyInput } from '../../../utils/money-input';
import { ACCOUNT_TYPES, moneyValidator, parseSignedMoney } from '../finance-labels';

const FIELDS = ['name', 'type', 'currencyCode', 'bankName', 'accountLast4', 'openingBalance', 'openingDate', 'notes', 'isActive'];

/**
 * Crear o editar una cuenta financiera (finance.approve).
 * state: { mode: 'create' } | { mode: 'edit', account }
 * currencies: [{ code, name }] activas (de /lookups/finance).
 */
export function AccountFormModal({ state, currencies, baseCurrency, onClose, onSaved }) {
  const editing = state?.mode === 'edit';
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      title={editing ? 'Editar cuenta' : 'Nueva cuenta'}
      description={editing ? undefined : 'Un banco, la caja o una billetera digital. Cada cuenta maneja una sola moneda.'}
    >
      {state && (
        <AccountForm
          key={state.account?.id ?? 'new'}
          account={state.account}
          currencies={currencies}
          baseCurrency={baseCurrency}
          onCancel={onClose}
          onSaved={onSaved}
        />
      )}
    </Modal>
  );
}

function AccountForm({ account, currencies, baseCurrency, onCancel, onSaved }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const editing = Boolean(account);
  const today = todayIn(me.company?.timezone);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm({
    defaultValues: {
      name: account?.name ?? '',
      type: account?.type ?? 'bank',
      currencyCode: account?.currencyCode ?? baseCurrency ?? 'COP',
      bankName: account?.bankName ?? '',
      accountLast4: account?.accountLast4 ?? '',
      openingBalance: account ? formatNumber(account.openingBalance, { minimumFractionDigits: 0, maximumFractionDigits: 2 }) : '',
      openingDate: account?.openingDate ?? today,
      notes: account?.notes ?? '',
      isActive: account?.isActive ?? true,
    },
  });

  register('isActive');
  const [type, currencyCode, openingBalance, isActive] = useWatch({ control, name: ['type', 'currencyCode', 'openingBalance', 'isActive'] });
  const parsedOpening = parseSignedMoney(openingBalance, parseMoneyInput);
  const showBank = type === 'bank' || type === 'digital_wallet';

  const currencyOptions = currencies.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }));
  if (account && !currencyOptions.some((c) => c.value === account.currencyCode)) {
    currencyOptions.push({ value: account.currencyCode, label: `${account.currencyCode} (inactiva)` });
  }

  const onSubmit = async (values) => {
    try {
      const payload = Object.fromEntries(FIELDS.map((field) => [field, values[field]]));
      payload.openingBalance = parseSignedMoney(values.openingBalance, parseMoneyInput) || '0';
      payload.accountLast4 = values.accountLast4.trim();
      if (!showBank) payload.bankName = '';
      if (editing) {
        const changes = Object.fromEntries(FIELDS.filter((field) => dirtyFields[field]).map((field) => [field, payload[field]]));
        if (dirtyFields.type && !showBank) changes.bankName = '';
        await updateFinancialAccount(account.id, changes);
        toast.success(`"${values.name.trim()}" se actualizó.`);
      } else {
        delete payload.isActive;
        const created = await createFinancialAccount(payload);
        toast.success(`La cuenta "${created.name}" quedó lista.`);
      }
      onSaved();
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      if (error.status === 409 && error.details?.[0]?.field) {
        setError(error.details[0].field, { type: 'server', message: error.message }, { shouldFocus: true });
        return;
      }
      toast.error(errorMessage(error), { title: 'No se pudo guardar la cuenta' });
    }
  };

  return (
    <form className="finance-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="finance-form__grid">
        <Input
          label="Nombre"
          required
          data-autofocus
          placeholder="Bancolombia Ahorros"
          className="finance-form__full"
          error={errors.name?.message}
          {...register('name', {
            validate: (value) => (value.trim().length >= 2 && value.trim().length <= 100) || 'El nombre debe tener entre 2 y 100 caracteres',
          })}
        />
        <Select
          label="Tipo"
          options={Object.entries(ACCOUNT_TYPES).map(([value, { label }]) => ({ value, label }))}
          error={errors.type?.message}
          {...register('type')}
        />
        <Select label="Moneda" options={currencyOptions} error={errors.currencyCode?.message} {...register('currencyCode')} />
        {showBank && (
          <>
            <Input
              label={type === 'bank' ? 'Banco' : 'Plataforma'}
              placeholder={type === 'bank' ? 'Bancolombia' : 'Payoneer, Nequi…'}
              error={errors.bankName?.message}
              {...register('bankName', { maxLength: { value: 100, message: 'Máximo 100 caracteres' } })}
            />
            <Input
              label="Últimos 4 dígitos"
              inputMode="numeric"
              maxLength={4}
              placeholder="4821"
              hint="Solo como referencia: nunca el número completo."
              error={errors.accountLast4?.message}
              {...register('accountLast4', {
                validate: (value) => !value.trim() || /^\d{4}$/.test(value.trim()) || 'Escribe exactamente 4 dígitos',
              })}
            />
          </>
        )}
      </div>

      <section className="finance-form__section">
        <h4 className="finance-form__title">Saldo inicial</h4>
        {editing && (
          <Alert tone="info" title="Punto de partida del saldo">
            La moneda, el saldo inicial y su fecha solo se pueden cambiar mientras la cuenta no tenga pagos ni traslados.
          </Alert>
        )}
        <div className="finance-form__grid">
          <Input
            label="Saldo inicial"
            inputMode="decimal"
            suffix={currencyCode}
            placeholder="0"
            hint={
              parsedOpening && parsedOpening !== '0'
                ? `Se guardará como ${formatMoney(parsedOpening, currencyCode)}.`
                : 'Lo que había en la cuenta en la fecha indicada. Puede ser negativo (tarjeta o sobregiro).'
            }
            error={errors.openingBalance?.message}
            {...register('openingBalance', { validate: moneyValidator(parseMoneyInput, { allowNegative: true }) })}
          />
          <Input
            label="Fecha del saldo inicial"
            type="date"
            max={today}
            error={errors.openingDate?.message}
            {...register('openingDate', {
              validate: (value) => (!value ? 'Elige la fecha' : value <= today || 'No puede ser futura'),
            })}
          />
        </div>
      </section>

      <Textarea
        label="Notas"
        rows={2}
        error={errors.notes?.message}
        {...register('notes', { maxLength: { value: 500, message: 'Máximo 500 caracteres' } })}
      />

      {editing && (
        <label className="finance-form__switch">
          <Switch checked={isActive} label="Cuenta activa" onChange={(next) => setValue('isActive', next, { shouldDirty: true })} />
          <span>
            Cuenta activa
            <small>
              <Info aria-hidden="true" /> Una cuenta desactivada no recibe pagos ni traslados nuevos; su historial se conserva.
            </small>
          </span>
        </label>
      )}

      <div className="finance-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={editing && !isDirty}>
          {editing ? 'Guardar cambios' : 'Crear cuenta'}
        </Button>
      </div>
    </form>
  );
}
