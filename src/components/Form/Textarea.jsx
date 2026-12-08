import { useId } from 'react';
import { Field } from './Field';
import { describedBy } from './field-utils';

/** Texto largo (descripciones, observaciones). */
export function Textarea({
  label,
  hint,
  error,
  rows = 4,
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
      <textarea
        ref={ref}
        id={id}
        rows={rows}
        className="field__input field__input--textarea"
        required={required}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, { error, hint })}
        {...props}
      />
    </Field>
  );
}
