import { ChevronDown } from 'lucide-react';
import { useId } from 'react';
import { Field } from './Field';
import { describedBy } from './field-utils';

/**
 * Lista desplegable nativa (accesible y cómoda en móvil).
 * options: [{ value, label }]
 */
export function Select({
  label,
  hint,
  error,
  options = [],
  placeholder,
  id: providedId,
  required,
  disabled,
  className,
  ref,
  ...props
}) {
  const generatedId = useId();
  const id = providedId ?? generatedId;

  return (
    <Field
      id={id}
      label={label}
      hint={hint}
      error={error}
      required={required}
      disabled={disabled}
      className={className}
    >
      <div className="field__control">
        <select
          ref={ref}
          id={id}
          className="field__input field__input--select"
          required={required}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, { error, hint })}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown className="field__chevron" aria-hidden="true" />
      </div>
    </Field>
  );
}
