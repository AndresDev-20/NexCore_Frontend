import { Pencil, Plus, Rocket } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createProjectVersion, listProjectVersions, updateProjectVersion } from '../../../api/projects.api';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly } from '../../../utils/format';
import { VERSION_ENVIRONMENTS, environmentLabel } from '../project-labels';

const VERSION_PATTERN = /^v?\d+(\.\d+){0,3}([-+][0-9A-Za-z.-]+)?$/;

/** Registro de versiones publicadas (changelog), la más reciente primero. */
export function ProjectVersions({ project, canEdit, refreshKey, onChanged }) {
  const [state, setState] = useState({ rows: [], loading: true });
  const [form, setForm] = useState(null);

  useEffect(() => {
    let active = true;
    listProjectVersions(project.id)
      .then((rows) => active && setState({ rows, loading: false }))
      .catch(() => active && setState({ rows: [], loading: false }));
    return () => {
      active = false;
    };
  }, [project.id, refreshKey]);

  return (
    <Card
      title="Versiones"
      subtitle={project.currentVersion ? `En producción: ${project.currentVersion.version}` : undefined}
      actions={
        canEdit && (
          <Button size="sm" variant="secondary" icon={Plus} onClick={() => setForm({})}>
            Registrar
          </Button>
        )
      }
    >
      {state.loading ? (
        <Skeleton height="64px" radius="10px" />
      ) : state.rows.length === 0 ? (
        <EmptyState icon={Rocket} title="Sin versiones publicadas" description="Registra cada versión que publiques para llevar el historial de cambios." />
      ) : (
        <ol className="versions">
          {state.rows.map((version, index) => (
            <li
              key={version.id}
              className={`version version--${version.environment}${version.id === project.currentVersion?.id ? ' version--current' : ''}`}
              style={{ '--i': index }}
            >
              <div className="version__head">
                <span className="version__number">{version.version}</span>
                <span className="version__env">{environmentLabel(version.environment)}</span>
                {version.id === project.currentVersion?.id && <span className="version__current">Vigente</span>}
                <span className="version__date">
                  {formatDateOnly(version.releasedAt)}
                  {version.releasedBy && ` · ${version.releasedBy.fullName}`}
                </span>
                {canEdit && (
                  <Button size="sm" variant="ghost" icon={Pencil} iconOnly title="Corregir" aria-label={`Corregir la versión ${version.version}`} onClick={() => setForm({ version })} />
                )}
              </div>
              {version.notes && <p className="version__notes">{version.notes}</p>}
            </li>
          ))}
        </ol>
      )}

      <Modal open={Boolean(form)} onClose={() => setForm(null)} size="sm" title={form?.version ? 'Corregir versión' : 'Registrar versión'}>
        {form && (
          <VersionForm
            key={form.version?.id ?? 'new'}
            project={project}
            version={form.version}
            onCancel={() => setForm(null)}
            onSaved={() => {
              setForm(null);
              onChanged();
            }}
          />
        )}
      </Modal>
    </Card>
  );
}

function VersionForm({ project, version, onCancel, onSaved }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const today = todayIn(me.company?.timezone);
  const [values, setValues] = useState({
    version: version?.version ?? '',
    environment: version?.environment ?? 'production',
    releasedAt: version?.releasedAt ?? today,
    notes: version?.notes ?? '',
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (field) => (event) => setValues((v) => ({ ...v, [field]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    const next = {};
    if (!VERSION_PATTERN.test(values.version.trim())) next.version = 'Formato como 1.2.0, v1.2 o 2.0.0-beta.1';
    if (!values.releasedAt || values.releasedAt > today) next.releasedAt = 'No puede ser una fecha futura';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const data = { ...values, version: values.version.trim(), notes: values.notes.trim() || null };
      if (version) await updateProjectVersion(version.id, data);
      else await createProjectVersion(project.id, data);
      toast.success(version ? 'Se corrigió la versión.' : `Versión ${data.version} registrada.`);
      onSaved();
    } catch (error) {
      setBusy(false);
      const field = error.details?.[0]?.field;
      if (field) return setErrors({ [field]: error.status === 409 ? error.message : error.details[0].message });
      toast.error(errorMessage(error), { title: 'No se pudo guardar la versión' });
    }
  };

  return (
    <form className="project-form" onSubmit={submit} noValidate>
      <div className="project-form__grid">
        <Input label="Versión" required data-autofocus placeholder="1.2.0" value={values.version} onChange={set('version')} error={errors.version} />
        <Select label="Ambiente" options={VERSION_ENVIRONMENTS} value={values.environment} onChange={set('environment')} />
        <Input label="Publicada el" type="date" max={today} className="project-form__full" value={values.releasedAt} onChange={set('releasedAt')} error={errors.releasedAt} />
        <Textarea label="Cambios" rows={4} className="project-form__full" placeholder="- Nuevo reporte de ventas&#10;- Corrige el cálculo del IVA" value={values.notes} onChange={set('notes')} error={errors.notes} />
      </div>
      <div className="project-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" icon={Rocket} loading={busy}>
          {version ? 'Guardar' : 'Registrar'}
        </Button>
      </div>
    </form>
  );
}
