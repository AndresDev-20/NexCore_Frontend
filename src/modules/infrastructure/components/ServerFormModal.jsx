import { useForm, useWatch } from 'react-hook-form';
import { createServer, updateServer } from '../../../api/infrastructure.api';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { Switch } from '../../../components/Switch/Switch';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatNumber } from '../../../utils/format';
import { applyServerErrors } from '../../../utils/forms';
import { CREDENTIALS_HINT, SERVER_KINDS } from '../infrastructure-labels';
import { PRICE_FIELDS, changedPayload, currencyOptions, priceDefaults, pricePayload, withoutEmpty } from '../price-utils';
import { PriceFields } from './PriceFields';

const TEXT_FIELDS = ['name', 'kind', 'vendorId', 'ipAddress', 'hostname', 'operatingSystem', 'region', 'planName', 'contractedOn', 'renewsOn', 'credentialsLocation', 'notes'];
const RESOURCE_FIELDS = ['cpuCores', 'ramGb', 'storageGb', 'bandwidthTb'];
const ALL_FIELDS = [...TEXT_FIELDS, ...RESOURCE_FIELDS, ...PRICE_FIELDS, 'autoRenew'];

/** "8,5" → "8.5" (los recursos admiten coma o punto decimal). */
const decimalText = (value) => String(value ?? '').trim().replace(',', '.');
const plainNumber = (value) => (value === null || value === undefined ? '' : formatNumber(value, { maximumFractionDigits: 2, useGrouping: false }));

/**
 * Crear o editar un servidor (infrastructure.manage).
 * state: { mode: 'create' } | { mode: 'edit', server }
 * El precio contratado solo aparece con infrastructure.financial.
 */
export function ServerFormModal({ state, lookups, onClose, onSaved }) {
  const editing = state?.mode === 'edit';
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      size="lg"
      title={editing ? 'Editar servidor' : 'Nuevo servidor'}
      description={editing ? undefined : 'Un VPS, servidor dedicado, hosting o nube donde corren proyectos de Nexoon.'}
    >
      {state && lookups && <ServerForm key={state.server?.id ?? 'new'} server={state.server} lookups={lookups} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function ServerForm({ server, lookups, onCancel, onSaved }) {
  const { can } = useAuth();
  const toast = useToast();
  const canSeeCosts = can('infrastructure.financial');
  const editing = Boolean(server);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm({
    defaultValues: {
      name: server?.name ?? '',
      kind: server?.kind ?? 'vps',
      vendorId: server?.vendor?.id ?? '',
      ipAddress: server?.ipAddress ?? '',
      hostname: server?.hostname ?? '',
      operatingSystem: server?.operatingSystem ?? '',
      region: server?.region ?? '',
      planName: server?.planName ?? '',
      cpuCores: server?.cpuCores ?? '',
      ramGb: plainNumber(server?.ramGb),
      storageGb: plainNumber(server?.storageGb),
      bandwidthTb: plainNumber(server?.bandwidthTb),
      ...priceDefaults(server),
      contractedOn: server?.contractedOn ?? '',
      renewsOn: server?.renewsOn ?? '',
      autoRenew: server?.autoRenew ?? false,
      credentialsLocation: server?.credentialsLocation ?? '',
      notes: server?.notes ?? '',
    },
  });

  register('autoRenew');
  const [autoRenew, contractPrice, currencyCode, contractedOn] = useWatch({ control, name: ['autoRenew', 'contractPrice', 'currencyCode', 'contractedOn'] });

  const vendorOptions = lookups.vendors
    .filter((v) => !v.isArchived || v.id === server?.vendor?.id)
    .map((v) => ({ value: v.id, label: v.isArchived ? `${v.name} (archivado)` : v.name }));

  const decimalRule = (label, max) => ({
    validate: (value) => {
      const text = decimalText(value);
      if (!text) return true;
      if (!/^\d+(\.\d{1,2})?$/.test(text) || Number(text) <= 0) return `${label}: escribe un número mayor que 0 (máximo 2 decimales)`;
      return Number(text) <= max || `${label}: máximo ${formatNumber(max)}`;
    },
  });

  const payloadFrom = (values) => {
    const payload = Object.fromEntries(TEXT_FIELDS.map((f) => [f, typeof values[f] === 'string' ? values[f].trim() : values[f]]));
    payload.cpuCores = String(values.cpuCores).trim() === '' ? '' : Number(values.cpuCores);
    for (const f of ['ramGb', 'storageGb', 'bandwidthTb']) payload[f] = decimalText(values[f]);
    payload.autoRenew = values.autoRenew;
    return canSeeCosts ? { ...payload, ...pricePayload(values) } : payload;
  };

  const onSubmit = async (values) => {
    try {
      const payload = payloadFrom(values);
      if (editing) {
        const saved = await updateServer(server.id, changedPayload(ALL_FIELDS, dirtyFields, payload, canSeeCosts));
        toast.success(`"${saved.name}" se actualizó.`);
        onSaved(saved);
      } else {
        const created = await createServer(withoutEmpty(payload));
        toast.success(`El servidor "${created.name}" quedó registrado.`);
        onSaved(created);
      }
    } catch (error) {
      if (applyServerErrors(error, setError, ALL_FIELDS)) return;
      if (error.status === 409) {
        setError('name', { type: 'server', message: error.message }, { shouldFocus: true });
        return;
      }
      toast.error(errorMessage(error), { title: 'No se pudo guardar el servidor' });
    }
  };

  return (
    <form className="infra-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="infra-form__grid">
        <Input
          label="Nombre"
          required
          data-autofocus
          placeholder="VPS Producción 1"
          error={errors.name?.message}
          {...register('name', { validate: (v) => (v.trim().length >= 2 && v.trim().length <= 100) || 'El nombre debe tener entre 2 y 100 caracteres' })}
        />
        <Select label="Tipo" options={Object.entries(SERVER_KINDS).map(([value, { label }]) => ({ value, label }))} error={errors.kind?.message} {...register('kind')} />
        <Select
          label="Proveedor"
          placeholder="Sin proveedor"
          options={vendorOptions}
          hint="Hostinger, DigitalOcean, AWS… (se registran en Finanzas › Proveedores)."
          error={errors.vendorId?.message}
          {...register('vendorId')}
        />
        <Input label="Plan" placeholder="KVM 2" error={errors.planName?.message} {...register('planName', { maxLength: { value: 100, message: 'Máximo 100 caracteres' } })} />
      </div>

      <section className="infra-form__section">
        <h4 className="infra-form__title">Acceso y ubicación</h4>
        <div className="infra-form__grid">
          <Input label="Hostname" placeholder="vps1.nexoon.co" error={errors.hostname?.message} {...register('hostname')} />
          <Input label="IP" placeholder="203.0.113.10" error={errors.ipAddress?.message} {...register('ipAddress')} />
          <Input label="Sistema operativo" placeholder="Ubuntu 24.04 LTS" error={errors.operatingSystem?.message} {...register('operatingSystem', { maxLength: { value: 100, message: 'Máximo 100 caracteres' } })} />
          <Input label="Región" placeholder="Estados Unidos (Boston)" error={errors.region?.message} {...register('region', { maxLength: { value: 100, message: 'Máximo 100 caracteres' } })} />
          <Input
            label="Dónde están las credenciales"
            className="infra-form__full"
            placeholder="Bitwarden › Servidores › VPS Producción 1"
            hint={CREDENTIALS_HINT}
            error={errors.credentialsLocation?.message}
            {...register('credentialsLocation', { maxLength: { value: 255, message: 'Máximo 255 caracteres' } })}
          />
        </div>
      </section>

      <section className="infra-form__section">
        <h4 className="infra-form__title">Recursos contratados</h4>
        <div className="infra-form__grid infra-form__grid--resources">
          <Input
            label="vCPU"
            inputMode="numeric"
            placeholder="2"
            error={errors.cpuCores?.message}
            {...register('cpuCores', { validate: (v) => String(v).trim() === '' || (/^\d+$/.test(String(v).trim()) && Number(v) >= 1 && Number(v) <= 1024) || 'Entero entre 1 y 1024' })}
          />
          <Input label="RAM" inputMode="decimal" suffix="GB" placeholder="8" error={errors.ramGb?.message} {...register('ramGb', decimalRule('RAM', 999999))} />
          <Input label="Disco" inputMode="decimal" suffix="GB" placeholder="100" error={errors.storageGb?.message} {...register('storageGb', decimalRule('Disco', 99999999))} />
          <Input label="Transferencia" inputMode="decimal" suffix="TB" placeholder="8" error={errors.bandwidthTb?.message} {...register('bandwidthTb', decimalRule('Transferencia', 999999))} />
        </div>
      </section>

      <section className="infra-form__section">
        <h4 className="infra-form__title">Contrato y renovación</h4>
        <div className="infra-form__grid">
          <Input label="Contratado el" type="date" error={errors.contractedOn?.message} {...register('contractedOn')} />
          <Input
            label="Próxima renovación"
            type="date"
            min={contractedOn || undefined}
            error={errors.renewsOn?.message}
            {...register('renewsOn', { validate: (v, values) => !v || !values.contractedOn || v >= values.contractedOn || 'No puede ser anterior a la contratación' })}
          />
        </div>
        {canSeeCosts && (
          <PriceFields
            register={register}
            errors={errors}
            currencies={currencyOptions(lookups.currencies, server?.currencyCode)}
            contractPrice={contractPrice}
            currencyCode={currencyCode}
            hint="Lo que dice el plan. El costo real sale de las cuentas por pagar."
          />
        )}
        <label className="infra-form__switch">
          <Switch checked={autoRenew} label="Renovación automática" onChange={(next) => setValue('autoRenew', next, { shouldDirty: true })} />
          <span>
            Renovación automática
            <small>El proveedor cobra solo al vencer. Igual aparecerá en Renovaciones para revisarla.</small>
          </span>
        </label>
      </section>

      <Textarea label="Notas" rows={2} error={errors.notes?.message} {...register('notes', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })} />

      <div className="infra-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={editing && !isDirty}>
          {editing ? 'Guardar cambios' : 'Registrar servidor'}
        </Button>
      </div>
    </form>
  );
}
