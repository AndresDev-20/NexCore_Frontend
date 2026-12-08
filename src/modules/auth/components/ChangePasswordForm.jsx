import { Check, KeyRound } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '../../../components/Button/Button';
import { PasswordInput } from '../../../components/Form/PasswordInput';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import '../pages/AuthForms.css';

/** Mismas reglas que el backend (validators/auth.validator.js). */
const RULES = [
  { id: 'length', label: 'Mínimo 8 caracteres', test: (v) => v.length >= 8 },
  { id: 'letter', label: 'Al menos una letra', test: (v) => /[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(v) },
  { id: 'number', label: 'Al menos un número', test: (v) => /\d/.test(v) },
  { id: 'bytes', label: 'Máximo 72 caracteres', test: (v) => new TextEncoder().encode(v).length <= 72 },
];

/**
 * Formulario de cambio de contraseña. Lo usan la pantalla obligatoria del
 * primer ingreso y el modal del menú de usuario.
 *
 * @param {() => void} onSuccess   Qué hacer después de cambiarla.
 * @param {string} submitLabel     Texto del botón principal.
 * @param {import('react').ReactNode} secondaryAction  Botón extra bajo el principal.
 * @param {boolean} autoFocus      Enfocar el primer campo al montar.
 */
export function ChangePasswordForm({
  onSuccess,
  submitLabel = 'Guardar',
  secondaryAction,
  autoFocus = false,
}) {
  const { changePassword } = useAuth();
  const toast = useToast();

  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' } });

  const newPassword = useWatch({ control, name: 'newPassword' });

  const onSubmit = async ({ currentPassword, newPassword: password }) => {
    try {
      await changePassword(currentPassword, password);
      toast.success('Tu contraseña se actualizó. Las demás sesiones se cerraron.', {
        title: 'Contraseña cambiada',
      });
      onSuccess?.();
    } catch (error) {
      // Errores por campo del backend (422) se muestran en su campo.
      if (error.code === 'VALIDATION_ERROR' && error.details?.length) {
        error.details.forEach(({ field, message }) => {
          if (field === 'currentPassword' || field === 'newPassword') {
            setError(field, { message }, { shouldFocus: true });
          }
        });
        return;
      }
      toast.error(errorMessage(error), { title: 'No se pudo cambiar la contraseña' });
    }
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="auth-form__field" style={{ '--i': 1 }}>
        <PasswordInput
          label="Contraseña actual"
          autoComplete="current-password"
          autoFocus={autoFocus}
          error={errors.currentPassword?.message}
          {...register('currentPassword', { required: 'Ingresa tu contraseña actual' })}
        />
      </div>

      <div className="auth-form__field" style={{ '--i': 2 }}>
        <PasswordInput
          label="Nueva contraseña"
          autoComplete="new-password"
          error={errors.newPassword?.message}
          {...register('newPassword', {
            validate: (value) =>
              RULES.every((rule) => rule.test(value)) || 'La contraseña no cumple los requisitos',
          })}
        />
      </div>

      <ul className="password-checklist auth-form__field" style={{ '--i': 3 }} aria-label="Requisitos">
        {RULES.map((rule) => {
          const met = newPassword.length > 0 && rule.test(newPassword);
          return (
            <li
              key={rule.id}
              className={`password-checklist__item${met ? ' password-checklist__item--met' : ''}`}
            >
              <span className="password-checklist__icon" aria-hidden="true">
                <Check strokeWidth={3} />
              </span>
              {rule.label}
              <span className="sr-only">{met ? '(cumplido)' : '(pendiente)'}</span>
            </li>
          );
        })}
      </ul>

      <div className="auth-form__field" style={{ '--i': 4 }}>
        <PasswordInput
          label="Confirma la nueva contraseña"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword', {
            validate: (value, values) => value === values.newPassword || 'Las contraseñas no coinciden',
          })}
        />
      </div>

      <div className="auth-form__field" style={{ '--i': 5 }}>
        <Button type="submit" size="lg" icon={KeyRound} loading={isSubmitting} className="auth-form__submit">
          {isSubmitting ? 'Guardando…' : submitLabel}
        </Button>
      </div>

      {secondaryAction && (
        <div className="auth-form__field" style={{ '--i': 6 }}>
          {secondaryAction}
        </div>
      )}
    </form>
  );
}
