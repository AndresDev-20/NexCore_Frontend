import { UploadCloud, X } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { fileSize } from '../document-labels';
import { FileIcon } from './FileIcon';

/**
 * Zona para soltar o elegir UN archivo. Muestra el elegido (nombre y tamaño)
 * y el error de la revisión previa. accept: extensiones permitidas.
 */
export function FileDropzone({ file, onChange, error, accept = [], maxMb, disabled = false }) {
  const inputId = useId();
  const inputRef = useRef(null);
  const [over, setOver] = useState(false);

  const pick = (list) => {
    if (disabled || !list?.length) return;
    onChange(list[0]);
  };

  if (file) {
    const extension = file.name.split('.').pop().toLowerCase();
    return (
      <div className={`dcm-drop dcm-drop--chosen${error ? ' dcm-drop--error' : ''}`}>
        <FileIcon extension={extension} className="dcm-drop__file-icon" />
        <span className="dcm-drop__file">
          <strong>{file.name}</strong>
          <small>{fileSize(file.size)}</small>
        </span>
        {!disabled && (
          <button type="button" className="dcm-drop__clear" onClick={() => onChange(null)} aria-label="Quitar el archivo">
            <X aria-hidden="true" />
          </button>
        )}
        {error && (
          <p className="dcm-drop__error" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div>
      <label
        htmlFor={inputId}
        className={`dcm-drop${over ? ' dcm-drop--over' : ''}${error ? ' dcm-drop--error' : ''}`}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          pick(event.dataTransfer.files);
        }}
      >
        <UploadCloud className="dcm-drop__icon" aria-hidden="true" />
        <span className="dcm-drop__title">Arrastra el archivo aquí o haz clic para elegirlo</span>
        <span className="dcm-drop__hint">
          {accept.length ? `${accept.map((e) => e.toUpperCase()).join(', ')}` : ''}
          {maxMb ? ` · máximo ${maxMb} MB` : ''}
        </span>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          className="sr-only"
          accept={accept.map((e) => `.${e}`).join(',')}
          disabled={disabled}
          onChange={(event) => {
            pick(event.target.files);
            event.target.value = '';
          }}
        />
      </label>
      {error && (
        <p className="dcm-drop__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
