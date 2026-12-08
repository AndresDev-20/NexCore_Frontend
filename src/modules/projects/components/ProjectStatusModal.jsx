import { ArrowRight, Info } from 'lucide-react';
import { useState } from 'react';
import { changeProjectStatus } from '../../../api/projects.api';
import { Button } from '../../../components/Button/Button';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { CLOSED_STATUSES, PROJECT_STATUSES, STATUS_ORDER } from '../project-labels';
import { ProjectStatus } from './ProjectBits';

/** Cambiar el estado del proyecto (queda en su historial con la nota). project: el proyecto o null. */
export function ProjectStatusModal({ project, onClose, onSaved }) {
  return (
    <Modal open={Boolean(project)} onClose={onClose} size="md" title="Cambiar estado" description={project ? `${project.code} · ${project.name}` : undefined}>
      {project && <StatusForm key={project.id + project.status} project={project} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function StatusForm({ project, onCancel, onSaved }) {
  const toast = useToast();
  const [status, setStatus] = useState(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const reopening = CLOSED_STATUSES.includes(project.status);
  const noteRequired = reopening;

  const submit = async () => {
    const trimmed = note.trim();
    if (noteRequired && trimmed.length < 3) return setError('Explica por qué se reabre el proyecto (mínimo 3 caracteres)');
    if (trimmed && trimmed.length < 3) return setError('La nota debe tener al menos 3 caracteres');
    setBusy(true);
    try {
      const updated = await changeProjectStatus(project.id, { status, note: trimmed || undefined });
      toast.success(`${project.code} pasó a ${PROJECT_STATUSES[status].label}.`);
      onSaved(updated);
    } catch (err) {
      setBusy(false);
      if (err.code === 'VALIDATION_ERROR' && err.details?.[0]?.field === 'note') return setError(err.details[0].message);
      toast.error(errorMessage(err), { title: 'No se pudo cambiar el estado' });
    }
  };

  return (
    <div className="status-change">
      <p className="status-change__current">
        Estado actual <ProjectStatus status={project.status} />
      </p>

      <div className="status-change__options" role="radiogroup" aria-label="Nuevo estado">
        {STATUS_ORDER.filter((s) => s !== project.status).map((s, index) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={status === s}
            className={`status-change__option project-status--${s}${status === s ? ' status-change__option--selected' : ''}`}
            style={{ '--i': index }}
            onClick={() => {
              setStatus(s);
              setError(null);
            }}
          >
            <span className="project-status__dot" aria-hidden="true" />
            {PROJECT_STATUSES[s].label}
          </button>
        ))}
      </div>

      {status === 'production' && !project.actualDeliveryDate && (
        <p className="status-change__hint">
          <Info aria-hidden="true" /> Se registrará hoy como fecha de entrega real.
        </p>
      )}

      <Textarea
        label={noteRequired ? 'Motivo para reabrirlo' : 'Nota (opcional)'}
        required={noteRequired}
        rows={2}
        placeholder={noteRequired ? 'Ej.: El cliente retomó el proyecto con un nuevo alcance' : 'Ej.: Aprobado por el cliente en la reunión del lunes'}
        value={note}
        error={error ?? undefined}
        onChange={(event) => {
          setNote(event.target.value);
          setError(null);
        }}
      />

      <div className="project-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button icon={ArrowRight} disabled={!status} loading={busy} onClick={submit}>
          {status ? `Pasar a ${PROJECT_STATUSES[status].label}` : 'Elige el nuevo estado'}
        </Button>
      </div>
    </div>
  );
}
