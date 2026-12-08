import { ArrowDown } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { createTransfer } from '../../../api/finance.api';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Modal } from '../../../components/Modal/Modal';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatMoney, formatRate } from '../../../utils/format';
import { applyServerErrors } from '../../../utils/forms';
import { parseMoneyInput } from '../../../utils/money-input';
import { moneyValidator } from '../finance-labels';

const FIELDS = ['fromAccountId', 'toAccountId', 'amountFrom', 'amountTo', 'transferDate', 'reference', 'notes'];

/**
 * Trasladar dinero propio entre dos cuentas (finance.approve).
 * accounts: cuentas activas (de /lookups/finance). fromAccountId: origen sugerido.
 */
export function TransferModal({ open, accounts, fromAccountId, onClose, onSaved }) {
  return (
    <Modal open={open} onClose={onClose} title="Trasladar entre cuentas" description="Mover dinero propio, por ejemplo del banco a la caja. No es un ingreso ni un gasto.">
      {open && <TransferForm accounts={accounts} fromAccountId={fromAccountId} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function TransferForm({ accounts, fromAccountId, onCancel, onSaved }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const today = todayIn(me.company?.timezone);

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      fromAccountId: fromAccountId ?? accounts[0]?.id ?? '',
      toAccountId: accounts.find((a) => a.id !== (fromAccountId ?? accounts[0]?.id))?.id ?? '',
      amountFrom: '',
      amountTo: '',
      transferDate: today,
      reference: '',
      notes: '',
    },
  });

  const [fromId, toId, amountFrom, amountTo, transferDate] = useWatch({ control, name: ['fromAccountId', 'toAccountId', 'amountFrom', 'amountTo', 'transferDate'] });
  const from = accounts.find((a) => a.id === fromId);
  const to = accounts.find((a) => a.id === toId);
  const crossCurrency = Boolean(from && to && from.currencyCode !== to.currencyCode);
  const parsedFrom = parseMoneyInput(amountFrom);
  const parsedTo = parseMoneyInput(amountTo);
  // Solo para mostrar: la tasa que se guarda la calcula el servidor con aritmética exacta.
  const previewRate = crossCurrency && parsedFrom && parsedTo && Number(parsedFrom) > 0 ? Number(parsedTo) / Number(parsedFrom) : null;
  const latestOpening = [from?.openingDate, to?.openingDate].filter(Boolean).sort().pop();

  const options = accounts.map((a) => ({ value: a.id, label: `${a.name} · ${a.currencyCode}` }));

  const onSubmit = async (values) => {
    try {
      const payload = {
        fromAccountId: values.fromAccountId,
        toAccountId: values.toAccountId,
        amountFrom: parseMoneyInput(values.amountFrom),
        transferDate: values.transferDate,
        reference: values.reference.trim() || null,
        notes: values.notes.trim() || null,
      };
      if (crossCurrency) payload.amountTo = parseMoneyInput(values.amountTo);
      const created = await createTransfer(payload);
      toast.success(`Traslado ${created.code} registrado.`);
      onSaved(created);
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      toast.error(errorMessage(error), { title: 'No se pudo registrar el traslado' });
    }
  };

  return (
    <form className="finance-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="finance-transfer">
        <div className="finance-form__grid">
          <Select label="Sale de" options={options} error={errors.fromAccountId?.message} {...register('fromAccountId', { required: 'Elige la cuenta de origen' })} />
          <Input
            label="Monto que sale"
            inputMode="decimal"
            suffix={from?.currencyCode}
            placeholder="0"
            data-autofocus
            hint={parsedFrom ? formatMoney(parsedFrom, from?.currencyCode) : undefined}
            error={errors.amountFrom?.message}
            {...register('amountFrom', { validate: moneyValidator(parseMoneyInput, { required: true, positive: true }) })}
          />
        </div>
        <span className="finance-transfer__arrow" aria-hidden="true">
          <ArrowDown />
        </span>
        <div className="finance-form__grid">
          <Select
            label="Llega a"
            options={options}
            error={errors.toAccountId?.message}
            {...register('toAccountId', {
              required: 'Elige la cuenta destino',
              validate: (value, all) => value !== all.fromAccountId || 'Debe ser una cuenta distinta a la de origen',
            })}
          />
          {crossCurrency ? (
            <Input
              label="Monto que llega"
              inputMode="decimal"
              suffix={to?.currencyCode}
              placeholder="0"
              hint={previewRate ? `Tasa aproximada: 1 ${from.currencyCode} = ${formatRate(previewRate)} ${to.currencyCode}` : 'Lo que realmente llegó, después de la conversión.'}
              error={errors.amountTo?.message}
              {...register('amountTo', { validate: (value) => (crossCurrency ? moneyValidator(parseMoneyInput, { required: true, positive: true })(value) : true) })}
            />
          ) : (
            <p className="finance-transfer__same">Misma moneda: llega exactamente lo que sale.</p>
          )}
        </div>
      </div>

      <div className="finance-form__grid">
        <Input
          label="Fecha"
          type="date"
          max={today}
          min={latestOpening}
          error={errors.transferDate?.message}
          hint={latestOpening && transferDate < latestOpening ? `Debe ser desde el ${latestOpening}` : undefined}
          {...register('transferDate', { validate: (value) => (!value ? 'Elige la fecha' : value <= today || 'No puede ser futura') })}
        />
        <Input label="Referencia" placeholder="Retiro cajero" error={errors.reference?.message} {...register('reference', { maxLength: { value: 100, message: 'Máximo 100 caracteres' } })} />
        <Input label="Notas" className="finance-form__full" error={errors.notes?.message} {...register('notes', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })} />
      </div>

      <div className="finance-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting}>
          Registrar traslado
        </Button>
      </div>
    </form>
  );
}
