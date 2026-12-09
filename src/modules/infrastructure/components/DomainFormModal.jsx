import { useForm, useWatch } from 'react-hook-form';
import { createDomain, updateDomain } from '../../../api/infrastructure.api';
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
import { CREDENTIALS_HINT } from '../infrastructure-labels';
import { PRICE_FIELDS, changedPayload, currencyOptions, priceDefaults, pricePayload, withoutEmpty } from '../price-utils';
import { PriceFields } from './PriceFields';

const TEXT_FIELDS = ['name', 'registrarVendorId', 'projectId', 'clientId', 'serverId', 'dnsProvider', 'registeredOn', 'expiresOn', 'credentialsLocation', 'notes'];
const ALL_FIELDS = [...TEXT_FIELDS, ...PRICE_FIELDS, 'autoRenew'];

/** Mismo criterio que el backend: dominio completo en minúsculas, sin http:// ni rutas. */
const DOMAIN_PATTERN = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

/** Opciones de un catálogo: sin archivados/cancelados, salvo el que ya tiene el registro. */
const pick = (rows, currentId, isOff, label) =>
  rows.filter((row) => !isOff(row) || row.id === currentId).map((row) => ({ value: row.id, label: label(row) + (isOff(row) ? ' (no disponible)' : '') }));

/**
 * Crear o editar un dominio (infrastructure.manage).
 * state: { mode: 'create' } | { mode: 'edit', domain }
 */
export function DomainFormModal({ state, lookups, onClose, onSaved }) {
  const editing = state?.mode === 'edit';
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      size="lg"
      title={editing ? 'Editar dominio' : 'Nuevo dominio'}
      description={editing ? undefined : 'Un dominio de Nexoon o de un cliente: dónde se registró, a dónde apunta y cuándo vence.'}
    >
      {state && lookups && <DomainForm key={state.domain?.id ?? 'new'} domain={state.domain} lookups={lookups} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function DomainForm({ domain, lookups, onCancel, onSaved }) {
  const { can } = useAuth();
  const toast = useToast();
  const canSeeCosts = can('infrastructure.financial');
  const editing = Boolean(domain);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm({
    defaultValues: {
      name: domain?.name ?? '',
      registrarVendorId: domain?.registrar?.id ?? '',
      projectId: domain?.project?.id ?? '',
      clientId: domain?.client?.id ?? '',
      serverId: domain?.server?.id ?? '',
      dnsProvider: domain?.dnsProvider ?? '',
      registeredOn: domain?.registeredOn ?? '',
      expiresOn: domain?.expiresOn ?? '',
      autoRenew: domain?.autoRenew ?? false,
      ...priceDefaults(domain),
      credentialsLocation: domain?.credentialsLocation ?? '',
      notes: domain?.notes ?? '',
    },
  });

  register('autoRenew');
  const [autoRenew, projectId, contractPrice, currencyCode, registeredOn] = useWatch({
    control,
    name: ['autoRenew', 'projectId', 'contractPrice', 'currencyCode', 'registeredOn'],
  });
  // Fase 32: si el proyecto tiene un solo comprador, el dominio es de ese cliente; con varios, se elige entre ellos.
  const buyerIds = lookups.projects.find((p) => p.id === projectId)?.clientIds ?? [];
  const projectClientId = buyerIds.length === 1 ? buyerIds[0] : null;

  const projectField = register('projectId');
  const onProjectChange = (event) => {
    projectField.onChange(event);
    const buyers = lookups.projects.find((p) => p.id === event.target.value)?.clientIds ?? [];
    if (buyers.length === 1) setValue('clientId', buyers[0], { shouldDirty: true });
  };

  const vendorOptions = pick(lookups.vendors, domain?.registrar?.id, (v) => v.isArchived, (v) => v.name);
  const projectOptions = pick(lookups.projects, domain?.project?.id, (p) => p.isArchived, (p) => `${p.code} · ${p.name}`);
  const allClientOptions = pick(lookups.clients, domain?.client?.id, (c) => c.isArchived, (c) => c.name);
  const clientOptions = buyerIds.length > 1 ? allClientOptions.filter((o) => buyerIds.includes(o.value)) : allClientOptions;
  const serverOptions = pick(lookups.servers, domain?.server?.id, (s) => s.status === 'cancelled', (s) => s.name);

  const onSubmit = async (values) => {
    try {
      const payload = Object.fromEntries(TEXT_FIELDS.map((f) => [f, typeof values[f] === 'string' ? values[f].trim() : values[f]]));
      payload.name = payload.name.toLowerCase();
      payload.autoRenew = values.autoRenew;
      if (canSeeCosts) Object.assign(payload, pricePayload(values));
      if (editing) {
        const saved = await updateDomain(domain.id, changedPayload(ALL_FIELDS, dirtyFields, payload, canSeeCosts));
        toast.success(`"${saved.name}" se actualizó.`);
        onSaved(saved);
      } else {
        const created = await createDomain(withoutEmpty(payload));
        toast.success(`El dominio "${created.name}" quedó registrado.`);
        onSaved(created);
      }
    } catch (error) {
      if (applyServerErrors(error, setError, ALL_FIELDS)) return;
      if (error.status === 409) {
        setError('name', { type: 'server', message: error.message }, { shouldFocus: true });
        return;
      }
      toast.error(errorMessage(error), { title: 'No se pudo guardar el dominio' });
    }
  };

  return (
    <form className="infra-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="infra-form__grid">
        <Input
          label="Dominio"
          required
          data-autofocus
          placeholder="nexoon.co"
          hint="Sin http:// ni rutas. Se guarda en minúsculas."
          className="infra-form__full"
          error={errors.name?.message}
          {...register('name', {
            validate: (v) => DOMAIN_PATTERN.test(v.trim().toLowerCase()) || 'Escribe un dominio válido, por ejemplo nexoon.co o app.cliente.com.co',
          })}
        />
        <Select
          label="Registrador"
          placeholder="Sin indicar"
          options={vendorOptions}
          hint="El proveedor donde se compró (Hostinger, GoDaddy…)."
          error={errors.registrarVendorId?.message}
          {...register('registrarVendorId')}
        />
        <Input label="Proveedor DNS" placeholder="Cloudflare" error={errors.dnsProvider?.message} {...register('dnsProvider', { maxLength: { value: 100, message: 'Máximo 100 caracteres' } })} />
      </div>

      <section className="infra-form__section">
        <h4 className="infra-form__title">A quién pertenece y a dónde apunta</h4>
        <div className="infra-form__grid">
          <Select label="Proyecto" placeholder="Sin proyecto" options={projectOptions} error={errors.projectId?.message} {...projectField} onChange={onProjectChange} />
          <Select
            label="Cliente"
            placeholder={projectClientId ? undefined : 'Nexoon (sin cliente)'}
            options={clientOptions}
            disabled={Boolean(projectClientId)}
            hint={projectClientId ? 'Es el único cliente que compró el proyecto.' : buyerIds.length > 1 ? 'Elige uno de los clientes que compraron el proyecto.' : undefined}
            error={errors.clientId?.message}
            {...register('clientId')}
          />
          <Select label="Servidor" placeholder="Sin servidor" options={serverOptions} className="infra-form__full" error={errors.serverId?.message} {...register('serverId')} />
        </div>
      </section>

      <section className="infra-form__section">
        <h4 className="infra-form__title">Vigencia</h4>
        <div className="infra-form__grid">
          <Input label="Registrado el" type="date" error={errors.registeredOn?.message} {...register('registeredOn')} />
          <Input
            label="Vence el"
            type="date"
            min={registeredOn || undefined}
            error={errors.expiresOn?.message}
            {...register('expiresOn', { validate: (v, values) => !v || !values.registeredOn || v >= values.registeredOn || 'No puede ser anterior al registro' })}
          />
        </div>
        {canSeeCosts && (
          <PriceFields
            register={register}
            errors={errors}
            currencies={currencyOptions(lookups.currencies, domain?.currencyCode)}
            contractPrice={contractPrice}
            currencyCode={currencyCode}
            hint="Lo que cuesta renovarlo, normalmente anual."
          />
        )}
        <label className="infra-form__switch">
          <Switch checked={autoRenew} label="Renovación automática" onChange={(next) => setValue('autoRenew', next, { shouldDirty: true })} />
          <span>
            Renovación automática
            <small>El registrador lo renueva y cobra solo. Igual aparecerá en Renovaciones.</small>
          </span>
        </label>
      </section>

      <Input
        label="Dónde están las credenciales"
        placeholder="Bitwarden › Dominios › Hostinger"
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
          {editing ? 'Guardar cambios' : 'Registrar dominio'}
        </Button>
      </div>
    </form>
  );
}
