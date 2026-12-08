import { CalendarDays, PartyPopper } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { changeOpportunityStage } from '../../../api/opportunities.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatMoney, formatNumber } from '../../../utils/format';
import { applyServerErrors } from '../../../utils/forms';
import { parseMoneyInput } from '../../../utils/money-input';

/**
 * Ganar o perder una oportunidad.
 * state: { opportunity, outcome: 'won' | 'lost' }
 */
export function CloseOpportunityModal({ state, onClose, onSaved }) {
  const won = state?.outcome === 'won';
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      size="sm"
      title={won ? 'Ganar oportunidad' : 'Marcar como perdida'}
      description={state ? `${state.opportunity.title} · ${state.opportunity.client?.name ?? ''}` : undefined}
    >
      {state && <CloseForm key={`${state.opportunity.id}-${state.outcome}`} state={state} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function CloseForm({ state, onCancel, onSaved }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const { opportunity, outcome } = state;
  const won = outcome === 'won';
  const today = todayIn(me.company?.timezone);
  const clientStatus = opportunity.client?.status;

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      estimatedAmount: opportunity.estimatedAmount ? formatNumber(opportunity.estimatedAmount, { maximumFractionDigits: 2 }) : '',
      lostReason: '',
      closedAt: today,
    },
  });

  const amountText = useWatch({ control, name: 'estimatedAmount' });
  const parsed = parseMoneyInput(amountText);

  const onSubmit = async (values) => {
    const payload = { stage: outcome, closedAt: values.closedAt };
    if (won) payload.estimatedAmount = parseMoneyInput(values.estimatedAmount);
    else payload.lostReason = values.lostReason.trim();
    try {
      const updated = await changeOpportunityStage(opportunity.id, payload);
      if (won) {
        toast.success(
          clientStatus === 'prospect'
            ? `¡Ganada! ${opportunity.client.name} ahora es cliente.`
            : `¡Ganada! ${formatMoney(updated.estimatedAmount, updated.currencyCode)}.`,
          { title: opportunity.title }
        );
      } else {
        toast.info(`"${opportunity.title}" se marcó como perdida.`);
      }
      onSaved(updated);
    } catch (error) {
      if (applyServerErrors(error, setError, ['estimatedAmount', 'lostReason', 'closedAt'])) return;
      toast.error(errorMessage(error), { title: 'No se pudo cerrar la oportunidad' });
    }
  };

  return (
    <form className="client-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      {won && clientStatus !== 'client' && (
        <Alert tone="success" title={clientStatus === 'prospect' ? 'El prospecto pasará a ser cliente' : 'El cliente se reactivará'}>
          {clientStatus === 'prospect'
            ? `Al ganarla, ${opportunity.client?.name} quedará como cliente desde la fecha de cierre.`
            : `${opportunity.client?.name} está inactivo: al ganarla vuelve a estar activo como cliente.`}
        </Alert>
      )}

      {won ? (
        <Input
          label="Valor final"
          inputMode="decimal"
          required
          data-autofocus
          suffix={opportunity.currencyCode}
          hint={parsed ? `Se guardará como ${formatMoney(parsed, opportunity.currencyCode)}.` : 'Valor con el que se cerró el negocio.'}
          error={errors.estimatedAmount?.message}
          {...register('estimatedAmount', {
            validate: (value) => {
              const result = parseMoneyInput(value);
              if (!result) return 'Indica el valor con el que se ganó';
              return /^\d{1,16}(\.\d{1,2})?$/.test(result) || 'Máximo 2 decimales';
            },
          })}
        />
      ) : (
        <Textarea
          label="Motivo"
          required
          rows={3}
          data-autofocus
          placeholder="Ej.: Eligió un proveedor más económico"
          error={errors.lostReason?.message}
          {...register('lostReason', {
            validate: (value) => {
              const length = value.trim().length;
              return (length >= 3 && length <= 500) || 'Escribe el motivo (entre 3 y 500 caracteres)';
            },
          })}
        />
      )}

      <Input
        label="Fecha de cierre"
        type="date"
        icon={CalendarDays}
        max={today}
        error={errors.closedAt?.message}
        {...register('closedAt', {
          validate: (value) => (value && value <= today) || 'No puede ser una fecha futura',
        })}
      />

      <div className="client-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" variant={won ? 'primary' : 'danger'} icon={won ? PartyPopper : undefined} loading={isSubmitting}>
          {won ? 'Ganar' : 'Marcar como perdida'}
        </Button>
      </div>
    </form>
  );
}
