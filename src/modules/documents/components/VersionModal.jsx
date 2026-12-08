import { useState } from 'react';
import { uploadDocumentVersion } from '../../../api/documents.api';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { checkFile } from '../document-labels';
import { FileDropzone } from './FileDropzone';
import { UploadProgress } from './UploadProgress';

/** Subir una versión nueva: pasa a ser la vigente; las anteriores se conservan. */
export function VersionModal({ document: doc, lookups, onClose, onSaved }) {
  return (
    <Modal open={Boolean(doc)} onClose={onClose} title="Nueva versión" description={doc ? `${doc.title} · hoy es la versión ${doc.current?.version ?? 0}` : undefined}>
      {doc && lookups && <VersionForm doc={doc} lookups={lookups} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function VersionForm({ doc, lookups, onCancel, onSaved }) {
  const toast = useToast();
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState(null);
  const [note, setNote] = useState('');
  const [progress, setProgress] = useState(null);

  const submit = async (event) => {
    event.preventDefault();
    const problem = checkFile(file, lookups);
    if (problem) {
      setFileError(problem);
      return;
    }
    setProgress(0);
    try {
      const saved = await uploadDocumentVersion(doc.id, { note: note.trim() }, file, setProgress);
      toast.success(`Versión ${saved.current.version} guardada.`);
      onSaved(saved);
    } catch (error) {
      setProgress(null);
      const detail = error.details?.find((d) => d.field === 'file');
      if (detail || error.status === 413) setFileError(detail?.message ?? error.message);
      else toast.error(errorMessage(error), { title: 'No se pudo subir la versión' });
    }
  };

  const busy = progress !== null;
  return (
    <form className="dcm-form" onSubmit={submit} noValidate>
      <FileDropzone
        file={file}
        onChange={(next) => {
          setFile(next);
          setFileError(next ? checkFile(next, lookups) : null);
        }}
        error={fileError}
        accept={lookups.allowedExtensions}
        maxMb={lookups.maxUploadMb}
        disabled={busy}
      />
      <Input label="Nota" placeholder="Qué cambió en esta versión" maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} disabled={busy} />
      <UploadProgress value={progress} />
      <div className="dcm-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" loading={busy} disabled={!file || Boolean(fileError)}>
          Subir versión
        </Button>
      </div>
    </form>
  );
}
