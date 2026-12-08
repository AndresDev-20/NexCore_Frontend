import { Briefcase, CalendarDays, Percent } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { listClients } from '../../../api/clients.api';
import { createOpportunity, updateOpportunity } from '../../../api/opportunities.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatMoney, formatNumber } from '../../../utils/format';
import { applyServerErrors } from '../../../utils/forms';
import { parseMoneyInput } from '../../../utils/money-input';
import { OPEN_STAGES, OPPORTUNITY_STAGES } from '../client-labels';
import { ownerOptions, useCrmOptions } from '../hooks/useCrmOptions';

const EDITABLE = ['title', 'description', 'estimatedAmount', 'currencyCode', 'probability', 'expectedCloseDate', 'ownerUserId'];

/**
 * Crear o editar una oportunidad.
 * state: { mode: 'create', client?: { id, name }, stage? } | { mode: 'edit', opportunity }
 * Sin `client` (desde el embudo) se elige el cliente en el formulario.
 * La etapa no se edita aquí: se mueve en el embudo.
 */
export function OpportunityFormModal({ state, onClose, onSaved }) {
  const editing = state?.mode === 'edit';
  const clientName = editing ? state.opportunity.client?.name : state?.client?.name;
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      size="md"
      title={editing ? 'Editar oportunidad' : 'Nueva oportunidad'}
      description={clientName ? `Cliente: ${clientName}` : undefined}
    >
      {state && (
        <OpportunityForm key={state.opportunity?.id ?? 'new'} state={state} onCancel={onClose} onSaved={onSaved} />
      )}
    </Modal>
  );
}

/** "15000000.00" → "15.000.000" para el campo de texto. */
const amountToInput = (value) => (value ? formatNumber(value, { maximumFractionDigits: 2 }) : '');

function OpportunityForm({ state, onCancel, onSaved }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const { baseCurrency, currencies, users } = useCrmOptions();
  const opportunity = state.opportunity;
  const editing = Boolean(opportunity);
  const closed = editing && !opportunity.isOpen;
  const pickClient = !editing && !state.client;
  const [clients, setClients] = useState(null);

  // Desde el embudo: clientes (no archivados) para elegir.
  useEffect(() => {
    if (!pickClient) return;
    let active = true;
    listClients({ limit: 100, sort: 'name', archived: 'false' })
      .then(({ rows }) => active && setClients(rows))
      .catch(() => active && setClients([]));
    return () => {
      active = false;
    };
  }, [pickClient]);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm({
    defaultValues: {
      title: opportunity?.title ?? '',
      description: opportunity?.description ?? '',
      clientId: '',
      stage: state.stage ?? 'new',
      estimatedAmount: amountToInput(opportunity?.estimatedAmount),
      currencyCode: opportunity?.currencyCode ?? baseCurrency,
      probability: String(opportunity?.probability ?? OPPORTUNITY_STAGES[state.stage ?? 'new'].probability),
      expectedCloseDate: opportunity?.expectedCloseDate ?? '',
      ownerUserId: editing ? opportunity.owner?.id ?? '' : me.id,
    },
  });

  const [amountText, currencyCode] = useWatch({ control, name: ['estimatedAmount', 'currencyCode'] });
  const parsedAmount = parseMoneyInput(amountText);

  const currencyOptions = [...new Set([...currencies, currencyCode, baseCurrency])].filter(Boolean).map((code) => ({ value: code, label: code }));

  const toPayload = (values) => ({
    title: values.title,
    description: values.description,
    estimatedAmount: parseMoneyInput(values.estimatedAmount) || null,
    currencyCode: values.currencyCode,
    probability: Number(values.probability),
    expectedCloseDate: values.expectedCloseDate || null,
    ownerUserId: values.ownerUserId || null,
  });

  const onSubmit = async (values) => {
    try {
      const payload = toPayload(values);
      if (editing) {
        const changes = Object.fromEntries(EDITABLE.filter((f) => dirtyFields[f]).map((f) => [f, payload[f]]));
        await updateOpportunity(opportunity.id, changes);
        toast.success(`"${values.title.trim()}" se actualizó.`);
      } else {
        const clientId = pickClient ? values.clientId : state.client.id;
        const created = await createOpportunity({ ...payload, clientId, stage: values.stage });
        toast.success(`Se creó la oportunidad "${created.title}".`);
      }
      onSaved();
    } catch (error) {
      if (applyServerErrors(error, setError, [...EDITABLE, 'stage', 'clientId'])) return;
      if (error.status === 409 && error.details?.[0]?.field) {
        setError(error.details[0].field, { type: 'server', message: error.message }, { shouldFocus: true });
        return;
      }
      toast.error(errorMessage(error), { title: 'No se pudo guardar la oportunidad' });
    }
  };

  const amountHint = () => {
    if (closed) return 'La oportunidad está cerrada: para cambiar el valor hay que reabrirla.';
    if (!amountText) return 'Opcional ahora; se pide al ganarla.';
    if (parsedAmount === null) return undefined;
    return `Se guardará como ${formatMoney(parsedAmount, currencyCode)}.`;
  };

  return (
    <form className="client-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      {closed && (
        <Alert tone="info" title={`Oportunidad ${OPPORTUNITY_STAGES[opportunity.stage].label.toLowerCase()}`}>
          Puedes cambiar el título, la descripción, el responsable y la fecha; el valor, la moneda y la probabilidad quedan fijos.
        </Alert>
      )}
      <div className="client-form__grid">
        {pickClient && (
          <Select
            label="Cliente"
            required
            className="client-form__full"
            options={[
              { value: '', label: clients ? 'Elige el cliente o prospecto' : 'Cargando clientes…' },
              ...(clients ?? []).map((c) => ({ value: c.id, label: c.tradeName ? `${c.name} (${c.tradeName})` : c.name })),
            ]}
            hint={clients && clients.length === 0 ? 'Primero registra el cliente o prospecto en la pestaña Clientes.' : undefined}
            error={errors.clientId?.message}
            {...register('clientId', { validate: (value) => !pickClient || Boolean(value) || 'Elige el cliente' })}
          />
        )}
        <Input
          label="Título"
          icon={Briefcase}
          required
          data-autofocus
          className="client-form__full"
          placeholder="Ej.: Chatbot de WhatsApp para ventas"
          error={errors.title?.message}
          {...register('title', {
            validate: (value) => {
              const length = value.trim().length;
              return (length >= 3 && length <= 160) || 'El título debe tener entre 3 y 160 caracteres';
            },
          })}
        />
        <Input
          label="Valor estimado"
          inputMode="decimal"
          placeholder="0"
          suffix={currencyCode}
          disabled={closed}
          hint={amountHint()}
          error={errors.estimatedAmount?.message}
          {...register('estimatedAmount', {
            validate: (value) => {
              if (!value.trim()) return true;
              const parsed = parseMoneyInput(value);
              if (parsed === null) return 'Escribe un valor válido, por ejemplo 15.000.000';
              return /^\d{1,16}(\.\d{1,2})?$/.test(parsed) || 'Máximo 2 decimales';
            },
          })}
        />
        <Select
          label="Moneda"
          options={currencyOptions}
          disabled={closed || currencyOptions.length < 2}
          hint={currencyOptions.length < 2 ? `Solo está activa la moneda base (${baseCurrency}).` : undefined}
          error={errors.currencyCode?.message}
          {...register('currencyCode')}
        />
        {!editing && (
          <Select
            label="Etapa inicial"
            options={OPEN_STAGES.map((stage) => ({ value: stage, label: OPPORTUNITY_STAGES[stage].label }))}
            error={errors.stage?.message}
            {...register('stage', {
              onChange: (event) => setValue('probability', String(OPPORTUNITY_STAGES[event.target.value].probability)),
            })}
          />
        )}
        <Input
          label="Probabilidad"
          type="number"
          min={0}
          max={100}
          icon={Percent}
          disabled={closed}
          hint="Se sugiere según la etapa; ajústala si lo ves necesario."
          error={errors.probability?.message}
          {...register('probability', {
            validate: (value) => (/^\d{1,3}$/.test(value) && Number(value) <= 100) || 'Un número entre 0 y 100',
          })}
        />
        <Input
          label="Cierre estimado"
          type="date"
          icon={CalendarDays}
          error={errors.expectedCloseDate?.message}
          {...register('expectedCloseDate')}
        />
        <Select
          label="Responsable"
          options={ownerOptions(me, users, opportunity?.owner)}
          error={errors.ownerUserId?.message}
          {...register('ownerUserId')}
        />
        <Textarea
          label="Descripción"
          rows={3}
          className="client-form__full"
          placeholder="Qué necesita el cliente y qué le propondremos"
          error={errors.description?.message}
          {...register('description', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })}
        />
      </div>

      <div className="client-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={editing && !isDirty}>
          {editing ? 'Guardar cambios' : 'Crear oportunidad'}
        </Button>
      </div>
    </form>
  );
}
