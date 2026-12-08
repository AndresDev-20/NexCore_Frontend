import { AtSign, CheckCircle2, Globe, MapPin, Phone } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { createClient, updateClient } from '../../../api/clients.api';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { Segmented } from '../../../components/Segmented/Segmented';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { COUNTRIES } from '../../../utils/countries';
import { errorMessage } from '../../../utils/errors';
import { applyServerErrors } from '../../../utils/forms';
import { nitCheckDigit } from '../../../utils/nit';
import { CLIENT_SOURCES, CLIENT_STATUSES, CLIENT_TYPES, TAX_ID_TYPES } from '../client-labels';

const FIELDS = [
  'type', 'name', 'tradeName', 'taxIdType', 'taxId', 'taxIdDv', 'countryCode', 'city', 'address',
  'email', 'phone', 'website', 'status', 'source', 'ownerUserId', 'notes',
];

/**
 * Crear o editar un cliente.
 * state: { mode: 'create' } | { mode: 'edit', client }
 * users: usuarios activos para elegir responsable (de GET /lookups/crm).
 */
export function ClientFormModal({ state, users, onClose, onSaved }) {
  const editing = state?.mode === 'edit';
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      size="lg"
      title={editing ? 'Editar cliente' : 'Nuevo cliente'}
      description={editing ? undefined : 'Empieza como prospecto; pasará a cliente al ganar una oportunidad.'}
    >
      {state && (
        <ClientForm key={state.client?.id ?? 'new'} client={state.client} users={users} onCancel={onClose} onSaved={onSaved} />
      )}
    </Modal>
  );
}

/** "andina.co" → "https://andina.co" (la API exige la URL completa). */
function withProtocol(url) {
  const value = url.trim();
  if (!value) return '';
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

function ClientForm({ client, users, onCancel, onSaved }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const editing = Boolean(client);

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
      type: client?.type ?? 'company',
      name: client?.name ?? '',
      tradeName: client?.tradeName ?? '',
      taxIdType: client?.taxIdType ?? '',
      taxId: client?.taxId ?? '',
      taxIdDv: client?.taxIdDv ?? '',
      countryCode: client?.countryCode ?? 'CO',
      city: client?.city ?? '',
      address: client?.address ?? '',
      email: client?.email ?? '',
      phone: client?.phone ?? '',
      website: client?.website ?? '',
      status: client?.status ?? 'prospect',
      source: client?.source ?? '',
      ownerUserId: client ? client.owner?.id ?? '' : me.id,
      notes: client?.notes ?? '',
    },
  });

  register('type');
  const [type, taxIdType, taxId, taxIdDv] = useWatch({ control, name: ['type', 'taxIdType', 'taxId', 'taxIdDv'] });
  const expectedDv = useMemo(() => (taxIdType === 'NIT' && taxId ? nitCheckDigit(taxId) : null), [taxIdType, taxId]);
  const isCompany = type === 'company';

  // Al dejar de ser NIT, el dígito de verificación no aplica.
  useEffect(() => {
    if (taxIdType !== 'NIT' && taxIdDv) setValue('taxIdDv', '', { shouldDirty: true });
  }, [taxIdType, taxIdDv, setValue]);

  // Un cliente no vuelve a ser prospecto.
  const statusOptions = Object.entries(CLIENT_STATUSES)
    .filter(([key]) => !(editing && key === 'prospect' && client.status !== 'prospect'))
    .map(([value, { label }]) => ({ value, label }));

  // Sin permiso para ver usuarios: "yo", "sin asignar" y el responsable actual.
  const ownerOptions = [{ value: '', label: 'Sin asignar' }];
  const known = new Set();
  const addOwner = (id, label) => {
    if (!id || known.has(id)) return;
    known.add(id);
    ownerOptions.push({ value: id, label });
  };
  addOwner(me.id, `${me.fullName} (tú)`);
  if (client?.owner) addOwner(client.owner.id, client.owner.fullName);
  users.forEach((user) => addOwner(user.id, user.fullName));

  const toPayload = (values) => {
    const payload = Object.fromEntries(FIELDS.map((field) => [field, values[field]]));
    payload.website = withProtocol(values.website);
    if (!isCompany) payload.tradeName = '';
    return payload;
  };

  const onSubmit = async (values) => {
    try {
      const payload = toPayload(values);
      if (editing) {
        const changes = Object.fromEntries(FIELDS.filter((field) => dirtyFields[field]).map((field) => [field, payload[field]]));
        if (dirtyFields.type && !isCompany) changes.tradeName = '';
        await updateClient(client.id, changes);
        toast.success(`"${values.name.trim()}" se actualizó.`);
      } else {
        const created = await createClient(payload);
        toast.success(`"${created.name}" se registró como ${CLIENT_STATUSES[created.status].label.toLowerCase()}.`);
      }
      onSaved();
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      if (error.status === 409 && error.details?.[0]?.field) {
        setError(error.details[0].field, { type: 'server', message: error.message }, { shouldFocus: true });
        return;
      }
      toast.error(errorMessage(error), { title: 'No se pudo guardar el cliente' });
    }
  };

  const requiredTrim = (min, max, label) => (value) => {
    const length = value.trim().length;
    return (length >= min && length <= max) || `${label} debe tener entre ${min} y ${max} caracteres`;
  };

  return (
    <form className="client-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <section className="client-form__section">
        <div className="client-form__heading">
          <h4 className="client-form__title">Identificación</h4>
          <Segmented
            label="Tipo de cliente"
            options={CLIENT_TYPES}
            value={type}
            onChange={(value) => setValue('type', value, { shouldDirty: true })}
          />
        </div>
        <div className="client-form__grid">
          <Input
            label={isCompany ? 'Razón social' : 'Nombre completo'}
            required
            data-autofocus
            placeholder={isCompany ? 'Comercializadora Andina S.A.S.' : 'Laura Gómez'}
            className={isCompany ? undefined : 'client-form__full'}
            error={errors.name?.message}
            {...register('name', { validate: requiredTrim(2, 180, 'El nombre') })}
          />
          {isCompany && (
            <Input
              label="Nombre comercial"
              placeholder="Andina"
              error={errors.tradeName?.message}
              {...register('tradeName', { maxLength: { value: 120, message: 'Máximo 120 caracteres' } })}
            />
          )}
          <Select
            label="Tipo de identificación"
            options={[{ value: '', label: 'Sin identificación' }, ...TAX_ID_TYPES]}
            error={errors.taxIdType?.message}
            {...register('taxIdType', {
              validate: (value) => Boolean(value) || !getValues('taxId').trim() || 'Elige el tipo de identificación',
            })}
          />
          <div className="client-form__tax-id">
            <Input
              label="Número"
              inputMode={['NIT', 'CC'].includes(taxIdType) ? 'numeric' : undefined}
              placeholder={taxIdType === 'NIT' ? '900123456' : ''}
              disabled={!taxIdType}
              hint={!taxIdType ? 'Primero elige el tipo' : undefined}
              error={errors.taxId?.message}
              {...register('taxId', {
                validate: (value) => {
                  const clean = value.replace(/[\s.]/g, '');
                  if (!getValues('taxIdType')) return true;
                  if (!clean) return 'Escribe el número';
                  return /^[0-9A-Za-z-]{3,40}$/.test(clean) || 'Solo números, letras y guiones (3 a 40)';
                },
              })}
            />
            {taxIdType === 'NIT' && (
              <Input
                label="DV"
                inputMode="numeric"
                maxLength={1}
                className="client-form__dv"
                error={errors.taxIdDv?.message}
                {...register('taxIdDv', {
                  validate: (value) => (getValues('taxIdType') !== 'NIT' ? true : /^\d$/.test(value) || 'Falta el DV'),
                })}
              />
            )}
          </div>
          {expectedDv !== null && (
            <p className={`client-form__dv-hint client-form__full${String(taxIdDv) === expectedDv ? ' client-form__dv-hint--ok' : ''}`}>
              {String(taxIdDv) === expectedDv ? (
                <>
                  <CheckCircle2 aria-hidden="true" /> Dígito de verificación correcto
                </>
              ) : (
                <>
                  Para este NIT el dígito de verificación es <strong>{expectedDv}</strong>
                  <button
                    type="button"
                    className="client-form__dv-apply"
                    onClick={() => setValue('taxIdDv', expectedDv, { shouldDirty: true, shouldValidate: true })}
                  >
                    Usar {expectedDv}
                  </button>
                </>
              )}
            </p>
          )}
        </div>
      </section>

      <section className="client-form__section">
        <h4 className="client-form__title">Ubicación y contacto</h4>
        <div className="client-form__grid">
          <Select label="País" options={COUNTRIES} error={errors.countryCode?.message} {...register('countryCode')} />
          <Input label="Ciudad" icon={MapPin} error={errors.city?.message} {...register('city')} />
          <Input
            label="Dirección"
            className="client-form__full"
            error={errors.address?.message}
            {...register('address', { maxLength: { value: 200, message: 'Máximo 200 caracteres' } })}
          />
          <Input label="Correo" type="email" icon={AtSign} error={errors.email?.message} {...register('email')} />
          <Input label="Teléfono" type="tel" icon={Phone} error={errors.phone?.message} {...register('phone')} />
          <Input
            label="Sitio web"
            icon={Globe}
            placeholder="andina.co"
            className="client-form__full"
            hint="Si no escribes https:// se agrega automáticamente."
            error={errors.website?.message}
            {...register('website')}
          />
        </div>
      </section>

      <section className="client-form__section">
        <h4 className="client-form__title">Comercial</h4>
        <div className="client-form__grid">
          <Select
            label="Estado"
            options={statusOptions}
            hint={
              editing && client.status !== 'prospect'
                ? 'Un cliente no vuelve a ser prospecto: si deja de comprar, márcalo como inactivo.'
                : 'Al ganar una oportunidad, el prospecto pasa a cliente automáticamente.'
            }
            error={errors.status?.message}
            {...register('status')}
          />
          <Select
            label="Origen"
            options={[{ value: '', label: 'Sin especificar' }, ...CLIENT_SOURCES]}
            error={errors.source?.message}
            {...register('source')}
          />
          <Select
            label="Responsable comercial"
            options={ownerOptions}
            className="client-form__full"
            error={errors.ownerUserId?.message}
            {...register('ownerUserId')}
          />
          <Textarea
            label="Notas"
            rows={3}
            className="client-form__full"
            error={errors.notes?.message}
            {...register('notes', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })}
          />
        </div>
      </section>

      <div className="client-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={editing && !isDirty}>
          {editing ? 'Guardar cambios' : 'Registrar cliente'}
        </Button>
      </div>
    </form>
  );
}
