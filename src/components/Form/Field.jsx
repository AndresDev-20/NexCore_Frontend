import { AlertCircle } from 'lucide-react';
import './Field.css';

/**
 * Envoltorio común de los campos: etiqueta, ayuda y error.
 * Lo usan Input, Select y Textarea; no se usa directamente en las páginas.
 */
export function Field({ id, label, hint, error, required, disabled, className = '', children }) {
  const classes = [
    'field',
    error && 'field--invalid',
    disabled && 'field--disabled',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes}>
      {label && (
        <label className="field__label" htmlFor={id}>
          {label}
          {required && (
            <span className="field__required" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}

      {children}

      {error ? (
        <p id={`${id}-error`} className="field__error" role="alert">
          <AlertCircle aria-hidden="true" />
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="field__hint">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

