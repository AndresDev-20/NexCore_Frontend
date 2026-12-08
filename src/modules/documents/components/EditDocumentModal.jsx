import { useForm } from 'react-hook-form';
import { updateDocument } from '../../../api/documents.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { applyServerErrors } from '../../../utils/forms';
import { categoryOptions, hasConfirmedFinancialLink } from '../document-labels';

/** Opción explícita para no vincular (o quitar el vínculo). */
const NONE = { value: '', label: 'Ninguno' };
const FIELDS = ['title', 'category', 'description', 'clientId', 'projectId', 'contractId'];
const LINKS = ['clientId', 'projectId', 'contractId'];

/**
 * Editar datos y vínculos (cliente, proyecto, contrato) de un documento. Los
 * vínculos con tareas y finanzas se muestran pero se manejan desde su pantalla.
 */
export function EditDocumentModal({ document: doc, lookups, onClose, onSaved }) {
  return (
    <Modal open={Boolean(doc)} onClose={onClose} size="lg" title="Editar documento">
      {doc && lookups && <EditForm doc={doc} lookups={lookups} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function EditForm({ doc, lookups, onCancel, onSaved }) {
  const toast = useToast();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm({
    defaultValues: {
      title: doc.title,
      category: doc.category,
      description: doc.description ?? '',
      clientId: doc.client?.id ?? '',
      projectId: doc.project?.id ?? '',
      contractId: doc.contract?.id ?? '',
    },
  });

  // Opciones: las de las listas más el valor actual si no está (p. ej. proyecto archivado).
  const options = (list, current, label) => {
    const opts = list.map((x) => ({ value: x.id, label: label(x) }));
    if (current && !opts.some((o) => o.value === current.id)) opts.push({ value: current.id, label: `${label(current)} (actual)` });
    return opts;
  };

  const onSubmit = async (values) => {
    const body = {};
    for (const f of FIELDS) {
      if (!dirtyFields[f]) continue;
      body[f] = LINKS.includes(f) ? values[f] || null : f === 'description' ? values[f].trim() || null : values[f].trim?.() ?? values[f];
    }
    try {
      const saved = await updateDocument(doc.id, body);
      toast.success('El documento se actualizó.');
      onSaved(saved);
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      toast.error(errorMessage(error), { title: 'No se pudo guardar' });
    }
  };

  return (
    <form className="dcm-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="dcm-form__grid">
        <Input
          label="Título"
          required
          data-autofocus
          error={errors.title?.message}
          {...register('title', { validate: (v) => (v.trim().length >= 3 && v.trim().length <= 200) || 'Entre 3 y 200 caracteres' })}
        />
        <Select label="Categoría" options={categoryOptions} error={errors.category?.message} {...register('category')} />
      </div>
      <Textarea label="Descripción" rows={3} error={errors.description?.message} {...register('description', { maxLength: { value: 2000, message: 'Máximo 2000 caracteres' } })} />

      <section className="dcm-form__section">
        <h4 className="dcm-form__title">Vínculos</h4>
        <div className="dcm-form__grid dcm-form__grid--three">
          {(lookups.clients.length > 0 || doc.client) && (
            <Select label="Cliente" options={[NONE, ...options(lookups.clients, doc.client, (c) => c.name)]} error={errors.clientId?.message} {...register('clientId')} />
          )}
          <Select label="Proyecto" options={[NONE, ...options(lookups.projects, doc.project, (p) => `${p.code} · ${p.name}`)]} error={errors.projectId?.message} {...register('projectId')} />
          {(lookups.contracts.length > 0 || doc.contract) && (
            <Select label="Contrato" options={[NONE, ...options(lookups.contracts, doc.contract, (c) => `${c.code} · ${c.title}`)]} error={errors.contractId?.message} {...register('contractId')} />
          )}
        </div>
        {hasConfirmedFinancialLink(doc) && (
          <Alert tone="info" title="Soporte financiero">
            Respalda un movimiento confirmado: ese vínculo no se puede quitar ni cambiar, y el documento no se elimina.
          </Alert>
        )}
      </section>

      <div className="dcm-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
          Guardar cambios
        </Button>
      </div>
    </form>
  );
}
