import { useForm, useWatch } from 'react-hook-form';
import { createInfrastructureService, updateInfrastructureService } from '../../../api/infrastructure.api';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { Switch } from '../../../components/Switch/Switch';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { applyServerErrors } from '../../../utils/forms';
import { CREDENTIALS_HINT, SERVICE_TYPES } from '../infrastructure-labels';
import { PRICE_FIELDS, changedPayload, currencyOptions, priceDefaults, pricePayload, withoutEmpty } from '../price-utils';
import { PriceFields } from './PriceFields';

const TEXT_FIELDS = ['name', 'type', 'vendorId', 'serverId', 'domainId', 'projectId', 'planName', 'startedOn', 'renewsOn', 'credentialsLocation', 'notes'];
const ALL_FIELDS = [...TEXT_FIELDS, ...PRICE_FIELDS, 'autoRenew'];

const pick = (rows, currentId, isOff, label) =>
  rows.filter((row) => !isOff(row) || row.id === currentId).map((row) => ({ value: row.id, label: label(row) + (isOff(row) ? ' (no disponible)' : '') }));

/**
 * Crear o editar un servicio de infraestructura (infrastructure.manage):
 * certificado SSL, base de datos, backups, API, correo, SaaS…
 * state: { mode: 'create' } | { mode: 'edit', service }
 */
export function ServiceFormModal({ state, lookups, onClose, onSaved }) {
  const editing = state?.mode === 'edit';
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      size="lg"
      title={editing ? 'Editar servicio' : 'Nuevo servicio'}
      description={editing ? undefined : 'Certificados, bases de datos, almacenamiento, backups, APIs, correo o SaaS que usa Nexoon.'}
    >
      {state && lookups && <ServiceForm key={state.service?.id ?? 'new'} service={state.service} lookups={lookups} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function ServiceForm({ service, lookups, onCancel, onSaved }) {
  const { can } = useAuth();
  const toast = useToast();
  const canSeeCosts = can('infrastructure.financial');
  const editing = Boolean(service);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm({
    defaultValues: {
      name: service?.name ?? '',
      type: service?.type ?? 'ssl_certificate',
      vendorId: service?.vendor?.id ?? '',
      serverId: service?.server?.id ?? '',
      domainId: service?.domain?.id ?? '',
      projectId: service?.project?.id ?? '',
      planName: service?.planName ?? '',
      startedOn: service?.startedOn ?? '',
      renewsOn: service?.renewsOn ?? '',
      autoRenew: service?.autoRenew ?? false,
      ...priceDefaults(service),
      credentialsLocation: service?.credentialsLocation ?? '',
      notes: service?.notes ?? '',
    },
  });

  register('autoRenew');
  const [autoRenew, contractPrice, currencyCode, startedOn] = useWatch({ control, name: ['autoRenew', 'contractPrice', 'currencyCode', 'startedOn'] });

  const onSubmit = async (values) => {
    try {
      const payload = Object.fromEntries(TEXT_FIELDS.map((f) => [f, typeof values[f] === 'string' ? values[f].trim() : values[f]]));
      payload.autoRenew = values.autoRenew;
      if (canSeeCosts) Object.assign(payload, pricePayload(values));
      if (editing) {
        const saved = await updateInfrastructureService(service.id, changedPayload(ALL_FIELDS, dirtyFields, payload, canSeeCosts));
        toast.success(`"${saved.name}" se actualizó.`);
        onSaved(saved);
      } else {
        const created = await createInfrastructureService(withoutEmpty(payload));
        toast.success(`El servicio "${created.name}" quedó registrado.`);
        onSaved(created);
      }
    } catch (error) {
      if (applyServerErrors(error, setError, ALL_FIELDS)) return;
      toast.error(errorMessage(error), { title: 'No se pudo guardar el servicio' });
    }
  };

  return (
    <form className="infra-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="infra-form__grid">
        <Input
          label="Nombre"
          required
          data-autofocus
          placeholder="Certificado SSL de nexoon.co"
          error={errors.name?.message}
          {...register('name', { validate: (v) => (v.trim().length >= 2 && v.trim().length <= 120) || 'El nombre debe tener entre 2 y 120 caracteres' })}
        />
        <Select label="Tipo" options={Object.entries(SERVICE_TYPES).map(([value, { label }]) => ({ value, label }))} error={errors.type?.message} {...register('type')} />
        <Select
          label="Proveedor"
          placeholder="Sin indicar"
          options={pick(lookups.vendors, service?.vendor?.id, (v) => v.isArchived, (v) => v.name)}
          error={errors.vendorId?.message}
          {...register('vendorId')}
        />
        <Input label="Plan" placeholder="Pro, 50 GB…" error={errors.planName?.message} {...register('planName', { maxLength: { value: 100, message: 'Máximo 100 caracteres' } })} />
      </div>

      <section className="infra-form__section">
        <h4 className="infra-form__title">Con qué se relaciona</h4>
        <div className="infra-form__grid">
          <Select
            label="Proyecto"
            placeholder="Sin proyecto (uso general)"
            options={pick(lookups.projects, service?.project?.id, (p) => p.isArchived, (p) => `${p.code} · ${p.name}`)}
            error={errors.projectId?.message}
            {...register('projectId')}
          />
          <Select
            label="Servidor"
            placeholder="Sin servidor"
            options={pick(lookups.servers, service?.server?.id, (s) => s.status === 'cancelled', (s) => s.name)}
            error={errors.serverId?.message}
            {...register('serverId')}
          />
          <Select
            label="Dominio"
            placeholder="Sin dominio"
            options={pick(lookups.domains, service?.domain?.id, (d) => d.status !== 'active', (d) => d.name)}
            hint="Por ejemplo, el dominio que protege un certificado o el del correo."
            className="infra-form__full"
            error={errors.domainId?.message}
            {...register('domainId')}
          />
        </div>
      </section>

      <section className="infra-form__section">
        <h4 className="infra-form__title">Vigencia</h4>
        <div className="infra-form__grid">
          <Input label="Desde" type="date" error={errors.startedOn?.message} {...register('startedOn')} />
          <Input
            label="Próxima renovación"
            type="date"
            min={startedOn || undefined}
            error={errors.renewsOn?.message}
            {...register('renewsOn', { validate: (v, values) => !v || !values.startedOn || v >= values.startedOn || 'No puede ser anterior al inicio' })}
          />
        </div>
        {canSeeCosts && (
          <PriceFields
            register={register}
            errors={errors}
            currencies={currencyOptions(lookups.currencies, service?.currencyCode)}
            contractPrice={contractPrice}
            currencyCode={currencyCode}
            hint="Lo que dice el plan. El costo real sale de las cuentas por pagar."
          />
        )}
        <label className="infra-form__switch">
          <Switch checked={autoRenew} label="Renovación automática" onChange={(next) => setValue('autoRenew', next, { shouldDirty: true })} />
          <span>
            Renovación automática
            <small>Se cobra solo al vencer. Igual aparecerá en Renovaciones.</small>
          </span>
        </label>
      </section>

      <Input
        label="Dónde están las credenciales"
        placeholder="Bitwarden › Servicios › Cloudflare"
        hint={CREDENTIALS_HINT}
        error={errors.credentialsLocation?.message}
        {...register('credentialsLocation', { maxLength: { value: 255, message: 'Máximo 255 caracteres' } })}
      />
      <Textarea label="Notas" rows={2} error={errors.notes?.message} {...register('notes', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })} />

      <div className="infra-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={editing && !isDirty}>
          {editing ? 'Guardar cambios' : 'Registrar servicio'}
        </Button>
      </div>
    </form>
  );
}
