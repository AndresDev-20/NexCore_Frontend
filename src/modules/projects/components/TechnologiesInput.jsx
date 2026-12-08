import { X } from 'lucide-react';
import { useId, useState } from 'react';
import { TECHNOLOGY_SUGGESTIONS } from '../project-labels';

const MAX_ITEMS = 20;
const MAX_LENGTH = 40;

/**
 * Campo de tecnologías como etiquetas: se escribe y se agrega con Enter o coma;
 * Retroceso con el campo vacío quita la última. No repite (sin distinguir
 * mayúsculas). value / onChange trabajan con un arreglo de textos.
 */
export function TechnologiesInput({ value = [], onChange, label = 'Tecnologías', hint, disabled }) {
  const id = useId();
  const listId = `${id}-suggestions`;
  const [text, setText] = useState('');
  const [error, setError] = useState(null);

  const add = (raw) => {
    const item = raw.trim().replace(/\s+/g, ' ');
    setText('');
    if (!item) return;
    if (item.length > MAX_LENGTH) return setError(`Cada tecnología admite máximo ${MAX_LENGTH} caracteres`);
    if (value.some((t) => t.toLowerCase() === item.toLowerCase())) return setError(`"${item}" ya está en la lista`);
    if (value.length >= MAX_ITEMS) return setError(`Máximo ${MAX_ITEMS} tecnologías`);
    setError(null);
    onChange([...value, item]);
  };

  const remove = (item) => onChange(value.filter((t) => t !== item));

  const onKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      add(text);
    } else if (event.key === 'Backspace' && !text && value.length) {
      remove(value[value.length - 1]);
    }
  };

  return (
    <div className={`field tech-input${disabled ? ' field--disabled' : ''}`}>
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <div className="tech-input__box">
        {value.map((tech) => (
          <span key={tech} className="tech-input__chip">
            {tech}
            {!disabled && (
              <button type="button" className="tech-input__remove" aria-label={`Quitar ${tech}`} onClick={() => remove(tech)}>
                <X aria-hidden="true" />
              </button>
            )}
          </span>
        ))}
        <input
          id={id}
          className="tech-input__field"
          list={listId}
          value={text}
          disabled={disabled}
          placeholder={value.length ? '' : 'Escribe y presiona Enter (React, Node.js…)'}
          onChange={(event) => {
            const next = event.target.value;
            // Elegir una sugerencia de la lista la agrega de inmediato.
            if (TECHNOLOGY_SUGGESTIONS.includes(next)) add(next);
            else setText(next);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => text && add(text)}
        />
      </div>
      <datalist id={listId}>
        {TECHNOLOGY_SUGGESTIONS.filter((s) => !value.some((t) => t.toLowerCase() === s.toLowerCase())).map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      {error ? (
        <p className="field__error" role="alert">
          {error}
        </p>
      ) : (
        <p className="field__hint">{hint ?? `${value.length} de ${MAX_ITEMS}. Enter o coma para agregar.`}</p>
      )}
    </div>
  );
}
