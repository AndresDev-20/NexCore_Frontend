import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { downloadDocumentFile, fetchDocumentFile } from '../../../api/documents.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Modal } from '../../../components/Modal/Modal';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { errorMessage } from '../../../utils/errors';

/**
 * Vista previa de un PDF o una imagen dentro de NexCore. El archivo se pide con
 * la sesión del usuario y se muestra desde la memoria del navegador (blob):
 * nunca hay un enlace público al archivo.
 * state: { documentId, file: { version, originalName, mimeType } }
 */
export function PreviewModal({ state, onClose }) {
  return (
    <Modal open={Boolean(state)} onClose={onClose} size="xl" title={state?.file.originalName ?? 'Vista previa'} description={state ? `Versión ${state.file.version}` : undefined}>
      {state && <Preview key={`${state.documentId}:${state.file.version}`} state={state} />}
    </Modal>
  );
}

function Preview({ state }) {
  const [result, setResult] = useState({ url: null, error: null });

  useEffect(() => {
    let url = null;
    let active = true;
    fetchDocumentFile(state.documentId, { version: state.file.version, inline: true })
      .then((blob) => {
        url = URL.createObjectURL(blob);
        if (active) setResult({ url, error: null });
      })
      .catch((error) => active && setResult({ url: null, error: errorMessage(error) }));
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [state.documentId, state.file.version]);

  if (result.error) {
    return (
      <Alert tone="danger" title="No se pudo abrir el archivo">
        {result.error}
      </Alert>
    );
  }
  if (!result.url) return <Skeleton height="60vh" radius="10px" />;

  return (
    <div className="dcm-preview">
      {state.file.mimeType === 'application/pdf' ? (
        // <object> muestra su contenido alterno si el navegador no tiene visor de PDF.
        <object className="dcm-preview__frame" data={result.url} type="application/pdf" aria-label={state.file.originalName}>
          <div className="dcm-preview__fallback">
            <p>Este navegador no puede mostrar el PDF aquí. Descárgalo para verlo.</p>
          </div>
        </object>
      ) : (
        <img className="dcm-preview__image" src={result.url} alt={state.file.originalName} />
      )}
      <div className="dcm-preview__actions">
        <Button variant="secondary" icon={Download} onClick={() => downloadDocumentFile(state.documentId, state.file.originalName, state.file.version)}>
          Descargar
        </Button>
      </div>
    </div>
  );
}
