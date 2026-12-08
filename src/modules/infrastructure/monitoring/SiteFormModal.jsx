import { Sparkles } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { createSite, updateSite } from '../../../api/monitoring.api';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { applyServerErrors } from '../../../utils/forms';
import { INTERVAL_OPTIONS } from './monitoring-labels';

const FIELDS = ['name', 'url', 'projectId', 'serverId', 'checkIntervalMinutes', 'expectedStatus'];

/** Mismo criterio que el backend: http(s), sin usuario ni contraseña. */
function validateUrl(value) {
  try {
    const url = new URL(value.trim());
    if (!['http:', 'https:'].includes(url.protocol)) return 'Debe empezar por https:// o http://';
    if (url.username || url.password) return 'No puede llevar usuario ni contraseña';
    return true;
  } catch {
    return 'Escribe una URL completa, por ejemplo https://app.cliente.co';
  }
}

/**
 * Crear o editar un sitio monitoreado (infrastructure.manage).
 * state: { mode: 'create' } | { mode: 'edit', site }. candidates: proyectos con
 * URL de producción aún sin monitorear (atajo para llenar el formulario).
 */
export function SiteFormModal({ state, lookups, candidates = [], onClose, onSaved }) {
  const editing = state?.mode === 'edit';
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      size="md"
      title={editing ? 'Editar sitio' : 'Monitorear un sitio'}
      description={editing ? undefined : 'NexCore revisará la URL y avisará si deja de responder.'}
    >
      {state && <SiteForm key={state.site?.id ?? 'new'} site={state.site} lookups={lookups} candidates={editing ? [] : candidates} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function SiteForm({ site, lookups, candidates, onCancel, onSaved }) {
  const toast = useToast();
  const editing = Boolean(site);
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm({
    defaultValues: {
      name: site?.name ?? '',
      url: site?.url ?? '',
      projectId: site?.project?.id ?? '',
      serverId: site?.server?.id ?? '',
      checkIntervalMinutes: String(site?.checkIntervalMinutes ?? 5),
      expectedStatus: site?.expectedStatus ? String(site.expectedStatus) : '',
    },
  });

  const applyCandidate = (candidate) => {
    setValue('name', candidate.name, { shouldDirty: true });
    setValue('url', candidate.url, { shouldDirty: true, shouldValidate: true });
    setValue('projectId', candidate.projectId, { shouldDirty: true });
  };

  const projectOptions = (lookups?.projects ?? []).filter((p) => !p.isArchived || p.id === site?.project?.id).map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }));
  const serverOptions = (lookups?.servers ?? []).filter((s) => s.status !== 'cancelled' || s.id === site?.server?.id).map((s) => ({ value: s.id, label: s.name }));

  const onSubmit = async (values) => {
    const payload = {
      name: values.name.trim(),
      url: values.url.trim(),
      projectId: values.projectId || null,
      serverId: values.serverId || null,
      checkIntervalMinutes: Number(values.checkIntervalMinutes),
      expectedStatus: values.expectedStatus ? Number(values.expectedStatus) : null,
    };
    try {
      if (editing) {
        const changed = Object.fromEntries(FIELDS.filter((f) => dirtyFields[f]).map((f) => [f, payload[f]]));
        const saved = await updateSite(site.id, changed);
        toast.success(`"${saved.name}" se actualizó.`);
        onSaved(saved);
      } else {
        const created = await createSite(Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== null)));
        toast.success(`"${created.name}" se revisará en el próximo minuto.`);
        onSaved(created);
      }
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      if (error.status === 409) {
        setError('url', { type: 'server', message: error.message }, { shouldFocus: true });
        return;
      }
      toast.error(errorMessage(error), { title: 'No se pudo guardar el sitio' });
    }
  };

  return (
    <form className="infra-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      {candidates.length > 0 && (
        <section className="mon-candidates" aria-label="Proyectos con URL de producción">
          <p className="mon-candidates__title">
            <Sparkles aria-hidden="true" /> Proyectos con URL de producción sin monitorear
          </p>
          <div className="mon-candidates__list">
            {candidates.slice(0, 6).map((c) => (
              <button key={c.projectId} type="button" className="mon-candidates__item" onClick={() => applyCandidate(c)}>
                <span className="mon-candidates__name">{`${c.code} · ${c.name}`}</span>
                <span className="mon-candidates__url">{c.url}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      <div className="infra-form__grid">
        <Input
          label="Nombre"
          required
          data-autofocus
          placeholder="Tienda de Clínica Sol"
          className="infra-form__full"
          error={errors.name?.message}
          {...register('name', { validate: (v) => (v.trim().length >= 2 && v.trim().length <= 120) || 'Entre 2 y 120 caracteres' })}
        />
        <Input
          label="URL"
          required
          type="url"
          placeholder="https://tienda.clinicasol.co"
          hint="Se revisa con GET, sin seguir redirecciones. Una página que no necesite iniciar sesión."
          className="infra-form__full"
          error={errors.url?.message}
          {...register('url', { validate: validateUrl })}
        />
        <Select label="Proyecto" placeholder="Sin proyecto" options={projectOptions} error={errors.projectId?.message} {...register('projectId')} />
        <Select label="Servidor" placeholder="Sin servidor" options={serverOptions} error={errors.serverId?.message} {...register('serverId')} />
        <Select label="Frecuencia" options={INTERVAL_OPTIONS} error={errors.checkIntervalMinutes?.message} {...register('checkIntervalMinutes')} />
        <Input
          label="Código esperado"
          type="number"
          inputMode="numeric"
          placeholder="2xx o 3xx"
          hint="Opcional: solo si el sitio debe responder un código exacto."
          error={errors.expectedStatus?.message}
          {...register('expectedStatus', { validate: (v) => !v || (Number(v) >= 100 && Number(v) <= 599 && Number.isInteger(Number(v))) || 'Entre 100 y 599' })}
        />
      </div>
      <div className="infra-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={editing && !isDirty}>
          {editing ? 'Guardar cambios' : 'Monitorear'}
        </Button>
      </div>
    </form>
  );
}
