import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { uploadDocument } from '../../../api/documents.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { applyServerErrors } from '../../../utils/forms';
import { categoryOptions, checkFile } from '../document-labels';
import { FileDropzone } from './FileDropzone';
import { UploadProgress } from './UploadProgress';

/** Opción explícita para no vincular (o quitar el vínculo). */
const NONE = { value: '', label: 'Ninguno' };
const FIELDS = ['category', 'title', 'description', 'note', 'clientId', 'projectId', 'contractId'];

/**
 * Subir un documento (documents.upload).
 * state: { fixed?: { field, id, label } (vínculo fijo, p. ej. desde una ficha), category? }
 * Sin vínculo fijo se puede elegir cliente, proyecto y contrato (según lookups).
 */
export function UploadDocumentModal({ state, lookups, onClose, onSaved }) {
  return (
    <Modal open={Boolean(state)} onClose={onClose} size="lg" title="Subir documento" description={state?.fixed ? `Quedará vinculado a ${state.fixed.label}.` : 'Se guarda en el almacenamiento privado de NexCore.'}>
      {state && lookups && <UploadForm state={state} lookups={lookups} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function UploadForm({ state, lookups, onCancel, onSaved }) {
  const toast = useToast();
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState(null);
  const [progress, setProgress] = useState(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { category: state.category ?? '', title: '', description: '', note: '', clientId: '', projectId: '', contractId: '' } });

  const choose = (next) => {
    setFile(next);
    setFileError(next ? checkFile(next, lookups) : null);
  };

  const onSubmit = async (values) => {
    const problem = checkFile(file, lookups);
    if (problem) {
      setFileError(problem);
      return;
    }
    const fields = {
      category: values.category,
      title: values.title.trim(),
      description: values.description.trim(),
      note: values.note.trim(),
      ...(state.fixed ? { [state.fixed.field]: state.fixed.id } : { clientId: values.clientId, projectId: values.projectId, contractId: values.contractId }),
    };
    setProgress(0);
    try {
      const doc = await uploadDocument(fields, file, setProgress);
      toast.success(`"${doc.title}" quedó guardado.`);
      onSaved(doc);
    } catch (error) {
      setProgress(null);
      const fileDetail = error.details?.find((d) => d.field === 'file');
      if (fileDetail || error.status === 413) {
        setFileError(fileDetail?.message ?? error.message);
        return;
      }
      if (applyServerErrors(error, setError, FIELDS)) return;
      toast.error(errorMessage(error), { title: 'No se pudo subir el documento' });
    }
  };

  const busy = isSubmitting;
  const showLinks = !state.fixed && (lookups.clients.length > 0 || lookups.projects.length > 0 || lookups.contracts.length > 0);

  return (
    <form className="dcm-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <FileDropzone file={file} onChange={choose} error={fileError} accept={lookups.allowedExtensions} maxMb={lookups.maxUploadMb} disabled={busy} />

      <div className="dcm-form__grid">
        <Select
          label="Categoría"
          required
          placeholder="Elige la categoría"
          options={categoryOptions}
          error={errors.category?.message}
          {...register('category', { required: 'Elige la categoría' })}
        />
        <Input
          label="Título"
          placeholder="Por defecto, el nombre del archivo"
          error={errors.title?.message}
          {...register('title', { validate: (v) => !v.trim() || (v.trim().length >= 3 && v.trim().length <= 200) || 'Entre 3 y 200 caracteres' })}
        />
      </div>

      {showLinks && (
        <section className="dcm-form__section">
          <h4 className="dcm-form__title">Vincular a (opcional)</h4>
          <div className="dcm-form__grid dcm-form__grid--three">
            {lookups.clients.length > 0 && (
              <Select label="Cliente" options={[NONE, ...lookups.clients.map((c) => ({ value: c.id, label: c.name }))]} error={errors.clientId?.message} {...register('clientId')} />
            )}
            {lookups.projects.length > 0 && (
              <Select label="Proyecto" options={[NONE, ...lookups.projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))]} error={errors.projectId?.message} {...register('projectId')} />
            )}
            {lookups.contracts.length > 0 && (
              <Select label="Contrato" options={[NONE, ...lookups.contracts.map((c) => ({ value: c.id, label: `${c.code} · ${c.title}` }))]} error={errors.contractId?.message} {...register('contractId')} />
            )}
          </div>
          <p className="dcm-form__hint">El contrato aporta su cliente y su proyecto; si eliges otros que no coinciden, se rechaza.</p>
        </section>
      )}

      <Textarea label="Descripción" rows={2} error={errors.description?.message} {...register('description', { maxLength: { value: 2000, message: 'Máximo 2000 caracteres' } })} />
      <Input label="Nota de la versión" placeholder="Firmado por ambas partes" error={errors.note?.message} {...register('note', { maxLength: { value: 500, message: 'Máximo 500 caracteres' } })} />

      {state.fixed?.warning && <Alert tone="info">{state.fixed.warning}</Alert>}
      <UploadProgress value={progress} />

      <div className="dcm-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" loading={busy} disabled={!file || Boolean(fileError)}>
          Subir
        </Button>
      </div>
    </form>
  );
}
