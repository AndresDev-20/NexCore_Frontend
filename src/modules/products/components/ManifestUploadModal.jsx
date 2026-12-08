import { useState } from 'react';
import { uploadProductManifest } from '../../../api/products.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { Segmented } from '../../../components/Segmented/Segmented';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { FileDropzone } from '../../documents/components/FileDropzone';
import { PLAN_CODES, PLAN_LABELS, manifestField } from '../product-labels';
import '../../documents/Documents.css';

const MODES = [
  { value: 'file', label: 'Elegir el archivo' },
  { value: 'paste', label: 'Pegar el contenido' },
];
const MAX_BYTES = 100 * 1024;

/**
 * Lee el JSON en el navegador (solo para revisar antes de enviar; quien valida
 * de verdad es el servidor). Devuelve { manifest } o { error }.
 */
function parseManifest(text) {
  if (!text.trim()) return { error: null, manifest: null };
  if (new Blob([text]).size > MAX_BYTES) return { error: 'El manifiesto supera 100 KB.' };
  try {
    const manifest = JSON.parse(text);
    if (manifest === null || typeof manifest !== 'object' || Array.isArray(manifest)) return { error: 'El contenido debe ser un objeto JSON { … }.' };
    return { manifest };
  } catch (error) {
    return { error: `No es un JSON válido: ${error.message}` };
  }
}

/** Subir nexcore.manifest.json: eligiendo el archivo o pegando su contenido (products.manage). */
export function ManifestUploadModal({ open, product, onClose, onUploaded }) {
  return (
    <Modal open={open} onClose={onClose} size="lg" title="Subir manifiesto" description={`El archivo nexcore.manifest.json de ${product.name} (productCode "${product.code}").`}>
      {open && <ManifestUploadForm product={product} onCancel={onClose} onUploaded={onUploaded} />}
    </Modal>
  );
}

function ManifestUploadForm({ product, onCancel, onUploaded }) {
  const toast = useToast();
  const [mode, setMode] = useState('file');
  const [file, setFile] = useState(null);
  const [text, setText] = useState('');
  const [fileError, setFileError] = useState(null);
  const [serverErrors, setServerErrors] = useState(null);
  const [sending, setSending] = useState(false);

  const parsed = parseManifest(text);
  const manifest = parsed.manifest;
  const otherProduct = manifest && typeof manifest.productCode === 'string' && manifest.productCode !== product.code;

  const chooseFile = async (chosen) => {
    setServerErrors(null);
    setFile(chosen);
    setFileError(null);
    if (!chosen) {
      setText('');
      return;
    }
    if (!chosen.name.toLowerCase().endsWith('.json')) {
      setFileError('Elige un archivo .json');
      setText('');
      return;
    }
    if (chosen.size > MAX_BYTES) {
      setFileError('El manifiesto supera 100 KB.');
      setText('');
      return;
    }
    setText(await chosen.text());
  };

  const submit = async () => {
    setSending(true);
    setServerErrors(null);
    try {
      const result = await uploadProductManifest(product.id, manifest);
      if (result.isNew) toast.success(`Manifiesto ${result.productVersion} recibido: ahora es el vigente.`);
      else toast.info(`Ese manifiesto (${result.productVersion}) ya estaba registrado${result.isCurrent ? ' y es el vigente' : ''}: no cambió nada.`);
      onUploaded(result);
    } catch (error) {
      if (error.code === 'VALIDATION_ERROR' && error.details?.length) setServerErrors(error.details);
      else toast.error(errorMessage(error), { title: 'No se pudo subir el manifiesto' });
    } finally {
      setSending(false);
    }
  };

  const plans = manifest?.plans && typeof manifest.plans === 'object' ? PLAN_CODES.filter((c) => manifest.plans[c]) : [];

  return (
    <div className="prd-form">
      <Segmented
        label="Cómo cargar el manifiesto"
        options={MODES}
        value={mode}
        onChange={(value) => {
          setMode(value);
          setServerErrors(null);
        }}
      />

      {mode === 'file' ? (
        <FileDropzone file={file} onChange={chooseFile} error={fileError ?? (file ? parsed.error : null)} accept={['json']} />
      ) : (
        <Textarea
          label="Contenido de nexcore.manifest.json"
          rows={12}
          className="prd-form__code"
          placeholder={'{\n  "manifestVersion": 1,\n  "productCode": "' + product.code + '",\n  …\n}'}
          value={text}
          onChange={(event) => {
            setFile(null);
            setServerErrors(null);
            setText(event.target.value);
          }}
          error={parsed.error ?? undefined}
          spellCheck={false}
        />
      )}

      {manifest && !parsed.error && (
        <div className="prd-preview" aria-live="polite">
          <dl className="prd-facts prd-facts--compact">
            <div>
              <dt>Producto</dt>
              <dd>
                {String(manifest.productName ?? '—')} <span className="prd-code">{String(manifest.productCode ?? '—')}</span>
              </dd>
            </div>
            <div>
              <dt>Versión</dt>
              <dd className="tabular-nums">{String(manifest.productVersion ?? '—')}</dd>
            </div>
            <div>
              <dt>Planes</dt>
              <dd>{plans.length ? plans.map((c) => PLAN_LABELS[c]).join(', ') : '—'}</dd>
            </div>
            <div>
              <dt>Funcionalidades · límites</dt>
              <dd className="tabular-nums">
                {Array.isArray(manifest.features) ? manifest.features.length : 0} · {Array.isArray(manifest.limits) ? manifest.limits.length : 0}
              </dd>
            </div>
          </dl>
          {otherProduct && (
            <Alert tone="warning" title="Es de otro producto">
              El manifiesto dice productCode «{manifest.productCode}» y este producto es «{product.code}»: el servidor lo rechazará.
            </Alert>
          )}
        </div>
      )}

      {serverErrors && (
        <Alert tone="danger" title={`El manifiesto no es válido (${serverErrors.length} ${serverErrors.length === 1 ? 'error' : 'errores'})`}>
          <ul className="prd-errors">
            {serverErrors.map((detail, index) => (
              <li key={`${detail.field}-${index}`}>
                <code>{manifestField(detail.field)}</code> {detail.message}
              </li>
            ))}
          </ul>
        </Alert>
      )}

      <div className="prd-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={sending}>
          Cancelar
        </Button>
        <Button onClick={submit} loading={sending} disabled={!manifest || Boolean(parsed.error) || Boolean(fileError)}>
          Subir manifiesto
        </Button>
      </div>
    </div>
  );
}
