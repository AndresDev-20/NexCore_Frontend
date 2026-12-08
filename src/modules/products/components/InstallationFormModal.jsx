import { useForm, useWatch } from 'react-hook-form';
import { createInstallation, updateInstallation } from '../../../api/installations.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { applyServerErrors } from '../../../utils/forms';
import { INSTALLATION_ENVIRONMENTS, INSTALLATION_TENANCIES } from '../product-labels';

const FIELDS = ['productId', 'name', 'baseUrl', 'tenancy', 'environment', 'serverId', 'clientId', 'notes'];
const EDITABLE = ['name', 'baseUrl', 'environment', 'serverId', 'clientId', 'notes'];

/** Revisión previa de la URL (la definitiva la hace el servidor). */
function urlProblem(value, environment) {
  let url;
  try {
    url = new URL(value.trim());
  } catch {
    return 'Escribe la URL completa, por ejemplo https://pos.cliente.co';
  }
  if (!['https:', 'http:'].includes(url.protocol)) return 'La URL debe empezar por https://';
  if (url.protocol === 'http:' && environment === 'production') return 'Una instalación de producción usa https://';
  if (url.username || url.password) return 'La URL no puede llevar usuario ni contraseña';
  if (url.search || url.hash) return 'La URL base no lleva parámetros (?…) ni anclas (#…)';
  return null;
}

/**
 * Crear o editar una instalación (products.manage).
 * state: { mode: 'create', productId? } | { mode: 'edit', installation }
 * Al crear, `onSaved` recibe { installation, credentials } (las credenciales se muestran una vez).
 */
export function InstallationFormModal({ state, lookups, onClose, onSaved }) {
  const editing = state?.mode === 'edit';
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      size="lg"
      title={editing ? `Editar ${state.installation.name}` : 'Nueva instalación'}
      description={editing ? undefined : 'Un despliegue de un producto (una URL). Al crearla verás sus credenciales una sola vez.'}
    >
      {state && lookups && <InstallationForm key={state.installation?.id ?? 'new'} state={state} lookups={lookups} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function InstallationForm({ state, lookups, onCancel, onSaved }) {
  const toast = useToast();
  const installation = state.installation;
  const editing = Boolean(installation);
  const revoked = installation?.status === 'revoked';

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm({
    defaultValues: {
      productId: installation?.product?.id ?? state.productId ?? '',
      name: installation?.name ?? '',
      baseUrl: installation?.baseUrl ?? '',
      tenancy: installation?.tenancy ?? 'single',
      environment: installation?.environment ?? 'production',
      serverId: installation?.server?.id ?? '',
      clientId: installation?.client?.id ?? '',
      notes: installation?.notes ?? '',
    },
  });
  const [tenancy, environment] = useWatch({ control, name: ['tenancy', 'environment'] });

  const products = lookups.products.filter((p) => p.status === 'active').map((p) => ({ value: p.id, label: `${p.name} (${p.code})` }));
  const clients = lookups.clients.filter((c) => !c.isArchived || c.id === installation?.client?.id).map((c) => ({ value: c.id, label: c.name }));
  if (installation?.client && !clients.some((c) => c.value === installation.client.id)) clients.push({ value: installation.client.id, label: installation.client.name });
  const servers = lookups.servers.filter((s) => s.status !== 'cancelled' || s.id === installation?.server?.id).map((s) => ({ value: s.id, label: s.name }));
  if (installation?.server && !servers.some((s) => s.value === installation.server.id)) servers.push({ value: installation.server.id, label: installation.server.name });

  const onSubmit = async (values) => {
    const payload = {
      productId: values.productId,
      name: values.name.trim(),
      baseUrl: values.baseUrl.trim(),
      tenancy: values.tenancy,
      environment: values.environment,
      serverId: values.serverId || null,
      clientId: values.tenancy === 'single' ? values.clientId || null : null,
      notes: values.notes.trim() || null,
    };
    try {
      if (editing) {
        const changed = EDITABLE.filter((f) => dirtyFields[f]);
        // La URL depende del ambiente (https en producción): se envían juntos.
        if (changed.includes('environment') && !changed.includes('baseUrl')) changed.push('baseUrl');
        const saved = await updateInstallation(installation.id, Object.fromEntries(changed.map((f) => [f, payload[f]])));
        toast.success(`"${saved.name}" se actualizó.`);
        onSaved(saved);
      } else {
        const result = await createInstallation(Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== null)));
        onSaved(result);
      }
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      if (error.status === 409 && error.details?.[0]?.field === 'name') {
        setError('name', { type: 'server', message: error.message }, { shouldFocus: true });
        return;
      }
      toast.error(errorMessage(error), { title: 'No se pudo guardar la instalación' });
    }
  };

  if (revoked) {
    return (
      <form className="prd-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Alert tone="info" title="Instalación revocada">
          Solo se pueden cambiar sus notas.
        </Alert>
        <Textarea label="Notas" rows={3} data-autofocus error={errors.notes?.message} {...register('notes', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })} />
        <div className="prd-form__actions">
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
    <form className="prd-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="prd-form__grid">
        <Select
          label="Producto"
          required
          placeholder="Elige el producto"
          options={editing ? [{ value: installation.product.id, label: installation.product.name }] : products}
          disabled={editing}
          error={errors.productId?.message}
          {...register('productId', { required: 'Elige el producto' })}
        />
        <Input
          label="Nombre"
          required
          data-autofocus
          placeholder="POS Clínica Sol"
          hint="Único dentro del producto."
          error={errors.name?.message}
          {...register('name', { validate: (v) => (v.trim().length >= 2 && v.trim().length <= 120) || 'Entre 2 y 120 caracteres' })}
        />
        <Input
          label="URL base"
          required
          className="prd-form__full"
          inputMode="url"
          placeholder="https://pos.cliente.co"
          hint="Donde está desplegado. NexCore enviará los avisos a esta URL + /api/nexcore/webhook."
          error={errors.baseUrl?.message}
          {...register('baseUrl', { validate: (v, values) => urlProblem(v, values.environment) ?? true, deps: ['environment'] })}
        />
        <Select
          label="Ambiente"
          options={Object.entries(INSTALLATION_ENVIRONMENTS).map(([value, { label }]) => ({ value, label }))}
          hint={environment === 'production' ? 'Su manifiesto define los planes que se venden.' : 'Su manifiesto se guarda pero no cambia los planes que se venden.'}
          error={errors.environment?.message}
          {...register('environment')}
        />
        <Select
          label="Clientes"
          options={Object.entries(INSTALLATION_TENANCIES).map(([value, { label }]) => ({ value, label }))}
          disabled={editing}
          hint={editing ? 'Fijo después de crearla.' : INSTALLATION_TENANCIES[tenancy].hint}
          error={errors.tenancy?.message}
          {...register('tenancy')}
        />
        {tenancy === 'single' && clients.length > 0 && (
          <Select
            label="Cliente"
            options={[{ value: '', label: 'Sin asignar todavía' }, ...clients]}
            hint="Opcional: también se asigna al activar su licencia."
            error={errors.clientId?.message}
            {...register('clientId')}
          />
        )}
        {servers.length > 0 && (
          <Select label="Servidor" options={[{ value: '', label: 'Ninguno' }, ...servers]} hint="Opcional: dónde corre." error={errors.serverId?.message} {...register('serverId')} />
        )}
      </div>
      <Textarea label="Notas" rows={2} error={errors.notes?.message} {...register('notes', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })} />

      <div className="prd-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={editing && !isDirty}>
          {editing ? 'Guardar cambios' : 'Crear y ver credenciales'}
        </Button>
      </div>
    </form>
  );
}
