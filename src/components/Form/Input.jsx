import { useId } from 'react';
import { Field } from './Field';
import { describedBy } from './field-utils';

/**
 * Campo de texto. Compatible con React Hook Form: `ref` llega como prop
 * (React 19), así que basta con {...register('name')}.
 *
 * @param {import('react').ComponentType} icon  Icono a la izquierda.
 * @param {string} suffix  Texto a la derecha (p. ej. "COP", "%").
 * @param {import('react').ReactNode} action  Botón a la derecha (p. ej. mostrar contraseña).
 */
export function Input({
  label,
  hint,
  error,
  icon: Icon,
  suffix,
  action,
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
        {Icon && <Icon className="field__icon" aria-hidden="true" />}
        <input
          ref={ref}
          id={id}
          className={[
            'field__input',
            Icon && 'field__input--with-icon',
            action && 'field__input--with-action',
          ]
            .filter(Boolean)
            .join(' ')}
          required={required}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, { error, hint })}
          {...props}
        />
        {suffix && <span className="field__suffix">{suffix}</span>}
        {action && <span className="field__action">{action}</span>}
      </div>
    </Field>
  );
}
