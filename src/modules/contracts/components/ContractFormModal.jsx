import { useForm, useWatch } from 'react-hook-form';
import { createContract, updateContract } from '../../../api/contracts.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { Switch } from '../../../components/Switch/Switch';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatMoney, formatNumber } from '../../../utils/format';
import { applyServerErrors } from '../../../utils/forms';
import { parseMoneyInput } from '../../../utils/money-input';
import { CONTRACT_TYPES } from '../contract-labels';

const FIELDS = [
  'clientId', 'projectId', 'ownerUserId', 'title', 'type', 'signedOn', 'startDate', 'endDate', 'autoRenew', 'renewalMonths', 'noticeDays',
  'contractValue', 'currencyCode', 'terms', 'notes',
];

/**
 * Crear o editar un contrato.
 * state: { mode: 'create', clientId? } | { mode: 'edit', contract }
 * Qué se edita depende del estado (como el backend): en borrador todo; activo
 * o suspendido, todo menos el cliente; terminado o cancelado, solo las notas.
 */
export function ContractFormModal({ state, lookups, onClose, onSaved }) {
  const editing = state?.mode === 'edit';
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      size="lg"
      title={editing ? `Editar ${state.contract.code}` : 'Nuevo contrato'}
      description={editing ? undefined : 'Se crea como borrador con su código. Actívalo cuando esté firmado y tenga fecha de inicio.'}
    >
      {state && lookups && <ContractForm key={state.contract?.id ?? 'new'} state={state} lookups={lookups} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function ContractForm({ state, lookups, onCancel, onSaved }) {
  const toast = useToast();
  const contract = state.contract;
  const editing = Boolean(contract);
  const closed = editing && ['ended', 'cancelled'].includes(contract.status);
  const clientLocked = editing && contract.status !== 'draft';

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    getValues,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm({
    defaultValues: {
      clientId: contract?.client?.id ?? state.clientId ?? '',
      projectId: contract?.project?.id ?? '',
      ownerUserId: contract?.owner?.id ?? '',
      title: contract?.title ?? '',
      type: contract?.type ?? 'maintenance',
      signedOn: contract?.signedOn ?? '',
      startDate: contract?.startDate ?? '',
      endDate: contract?.endDate ?? '',
      autoRenew: contract?.autoRenew ?? false,
      renewalMonths: contract?.renewalMonths ?? '',
      noticeDays: contract?.noticeDays ?? '',
      contractValue: contract?.contractValue ? formatNumber(contract.contractValue, { minimumFractionDigits: 0, maximumFractionDigits: 2 }) : '',
      currencyCode: contract?.currencyCode ?? '',
      terms: contract?.terms ?? '',
      notes: contract?.notes ?? '',
    },
  });

  register('autoRenew');
  const [clientId, autoRenew, startDate, contractValue, currencyCode] = useWatch({ control, name: ['clientId', 'autoRenew', 'startDate', 'contractValue', 'currencyCode'] });
  const parsedValue = parseMoneyInput(contractValue);

  // Solo los proyectos que el cliente compró (Fase 32: un proyecto se vende a varios; el backend lo exige).
  const projects = lookups.projects.filter((p) => (p.clientIds ?? []).includes(clientId) && (!p.isArchived || p.id === contract?.project?.id));
  const clientField = register('clientId', { required: 'Elige el cliente' });
  const onClientChange = (event) => {
    clientField.onChange(event);
    const project = lookups.projects.find((p) => p.id === getValues('projectId'));
    if (project && !(project.clientIds ?? []).includes(event.target.value)) setValue('projectId', '', { shouldDirty: true });
  };

  const clientOptions = lookups.clients
    .filter((c) => !c.isArchived || c.id === contract?.client?.id)
    .map((c) => ({ value: c.id, label: c.isArchived ? `${c.name} (archivado)` : c.name }));
  const currencyOptions = lookups.currencies.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }));
  if (contract?.currencyCode && !currencyOptions.some((c) => c.value === contract.currencyCode)) {
    currencyOptions.push({ value: contract.currencyCode, label: `${contract.currencyCode} (inactiva)` });
  }

  const intRule = (label, min, max) => ({
    validate: (v) => String(v).trim() === '' || (/^\d+$/.test(String(v).trim()) && Number(v) >= min && Number(v) <= max) || `${label}: entero entre ${min} y ${max}`,
  });

  const toPayload = (values) => ({
    clientId: values.clientId,
    projectId: values.projectId,
    ownerUserId: values.ownerUserId,
    title: values.title.trim(),
    type: values.type,
    signedOn: values.signedOn,
    startDate: values.startDate,
    endDate: values.endDate,
    autoRenew: values.autoRenew,
    renewalMonths: values.autoRenew && String(values.renewalMonths).trim() !== '' ? Number(values.renewalMonths) : '',
    noticeDays: String(values.noticeDays).trim() === '' ? '' : Number(values.noticeDays),
    contractValue: parseMoneyInput(values.contractValue) ?? '',
    currencyCode: values.currencyCode,
    terms: values.terms.trim(),
    notes: values.notes.trim(),
  });

  const onSubmit = async (values) => {
    try {
      const payload = toPayload(values);
      if (editing) {
        const changed = FIELDS.filter((f) => dirtyFields[f]);
        // Valor y moneda van juntos; renovación y meses también.
        if (changed.includes('contractValue') || changed.includes('currencyCode')) changed.push('contractValue', 'currencyCode');
        if (changed.includes('autoRenew')) changed.push('renewalMonths');
        const changes = Object.fromEntries([...new Set(changed)].filter((f) => !(clientLocked && f === 'clientId')).map((f) => [f, payload[f]]));
        const saved = await updateContract(contract.id, changes);
        toast.success(`${saved.code} se actualizó.`);
        onSaved(saved);
      } else {
        const body = Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== '' && v !== null));
        const created = await createContract(body);
        toast.success(`El contrato ${created.code} quedó como borrador.`);
        onSaved(created);
      }
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      toast.error(errorMessage(error), { title: 'No se pudo guardar el contrato' });
    }
  };

  if (closed) {
    return (
      <form className="ctr-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Alert tone="info" title="Contrato cerrado">
          Está {contract.status === 'ended' ? 'terminado' : 'cancelado'}: solo se pueden cambiar sus notas. Una renovación o un acuerdo nuevo se registra como otro contrato.
        </Alert>
        <Textarea label="Notas" rows={4} data-autofocus error={errors.notes?.message} {...register('notes', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })} />
        <div className="ctr-form__actions">
          <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
            Guardar notas
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form className="ctr-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="ctr-form__grid">
        <Input
          label="Título"
          required
          data-autofocus
          placeholder="Mantenimiento y soporte 2027"
          className="ctr-form__full"
          error={errors.title?.message}
          {...register('title', { validate: (v) => (v.trim().length >= 3 && v.trim().length <= 200) || 'El título debe tener entre 3 y 200 caracteres' })}
        />
        <Select
          label="Cliente"
          required
          placeholder="Elige el cliente"
          options={clientOptions}
          disabled={clientLocked}
          hint={clientLocked ? 'El cliente de un contrato activo no cambia.' : undefined}
          error={errors.clientId?.message}
          {...clientField}
          onChange={onClientChange}
        />
        <Select label="Tipo" options={Object.entries(CONTRACT_TYPES).map(([value, { label }]) => ({ value, label }))} error={errors.type?.message} {...register('type')} />
        <Select
          label="Proyecto"
          placeholder={clientId ? (projects.length ? 'Sin proyecto' : 'El cliente no tiene proyectos') : 'Elige primero el cliente'}
          options={projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))}
          disabled={!clientId}
          hint="Opcional. Su rentabilidad se mide en el proyecto."
          error={errors.projectId?.message}
          {...register('projectId')}
        />
        <Select
          label="Responsable"
          placeholder="Sin responsable"
          options={lookups.users.map((u) => ({ value: u.id, label: u.fullName }))}
          error={errors.ownerUserId?.message}
          {...register('ownerUserId')}
        />
      </div>

      <section className="ctr-form__section">
        <h4 className="ctr-form__title">Vigencia y renovación</h4>
        <div className="ctr-form__grid ctr-form__grid--three">
          <Input label="Firmado el" type="date" error={errors.signedOn?.message} {...register('signedOn')} />
          <Input label="Inicio" type="date" hint="Necesario para activarlo." error={errors.startDate?.message} {...register('startDate')} />
          <Input
            label="Fin"
            type="date"
            min={startDate || undefined}
            hint="Vacío = indefinido."
            error={errors.endDate?.message}
            {...register('endDate', {
              validate: (v, values) => {
                if (v && values.startDate && v < values.startDate) return 'No puede ser anterior al inicio';
                if (values.autoRenew && !v) return 'La renovación automática necesita fecha de fin';
                return true;
              },
            })}
          />
        </div>
        <label className="ctr-form__switch">
          <Switch checked={autoRenew} label="Renovación automática" onChange={(next) => setValue('autoRenew', next, { shouldDirty: true, shouldValidate: false })} />
          <span>
            Renovación automática
            <small>Al llegar el fin se renueva por los meses indicados, salvo que se avise antes.</small>
          </span>
        </label>
        <div className="ctr-form__grid">
          {autoRenew && (
            <Input
              label="Se renueva por"
              inputMode="numeric"
              suffix="meses"
              placeholder="12"
              error={errors.renewalMonths?.message}
              {...register('renewalMonths', {
                validate: (v, values) => (values.autoRenew && String(v).trim() === '' ? 'Indica cuántos meses' : intRule('Meses', 1, 60).validate(v)),
              })}
            />
          )}
          <Input
            label="Días de aviso"
            inputMode="numeric"
            suffix="días"
            placeholder="30"
            hint="Con cuánta anticipación se avisa que no se renueva."
            error={errors.noticeDays?.message}
            {...register('noticeDays', intRule('Días', 0, 365))}
          />
        </div>
      </section>

      <section className="ctr-form__section">
        <h4 className="ctr-form__title">Valor pactado</h4>
        <div className="ctr-form__grid">
          <Input
            label="Valor total"
            inputMode="decimal"
            suffix={currencyCode || undefined}
            placeholder="12.000.000"
            hint={parsedValue && currencyCode ? `Se guardará como ${formatMoney(parsedValue, currencyCode)}.` : 'Opcional. No es un cobro: los cobros salen de sus servicios recurrentes.'}
            error={errors.contractValue?.message}
            {...register('contractValue', {
              validate: (v, values) => {
                if (!String(v).trim()) return !values.currencyCode || 'Escribe el valor o quita la moneda';
                return parseMoneyInput(v) !== null || 'Escribe un valor válido, por ejemplo 12.000.000';
              },
            })}
          />
          <Select
            label="Moneda"
            placeholder="—"
            options={currencyOptions}
            error={errors.currencyCode?.message}
            {...register('currencyCode', { validate: (v, values) => Boolean(v) || !String(values.contractValue).trim() || 'Elige la moneda del valor' })}
          />
        </div>
      </section>

      <Textarea
        label="Condiciones"
        rows={6}
        placeholder="Alcance, horario de atención, tiempos de respuesta, forma de pago…"
        hint="Texto simple; se respetan los saltos de línea."
        error={errors.terms?.message}
        {...register('terms', { maxLength: { value: 10000, message: 'Máximo 10.000 caracteres' } })}
      />
      <Textarea label="Notas internas" rows={2} error={errors.notes?.message} {...register('notes', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })} />

      <div className="ctr-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={editing && !isDirty}>
          {editing ? 'Guardar cambios' : 'Crear borrador'}
        </Button>
      </div>
    </form>
  );
}
