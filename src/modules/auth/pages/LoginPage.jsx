import { LogIn, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { PasswordInput } from '../../../components/Form/PasswordInput';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { AuthLayout } from '../components/AuthLayout';
import './AuthForms.css';

/** Bloqueos temporales: aviso amarillo; el resto, error rojo. */
const WARNING_CODES = new Set(['ACCOUNT_LOCKED', 'RATE_LIMITED']);

export function LoginPage() {
  const { login, reason, clearReason } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [shaking, setShaking] = useState(false);
  const [errorToastId, setErrorToastId] = useState(null);
  const shownReason = useRef(null);

  // Aviso flotante cuando se llega aquí porque la sesión terminó (vencida,
  // cerrada en otro equipo...). El ref evita duplicarlo en modo estricto.
  useEffect(() => {
    if (!reason || shownReason.current === reason) return;
    shownReason.current = reason;
    toast.info(reason, { title: 'Sesión finalizada' });
    clearReason();
  }, [reason, toast, clearReason]);

  const {
    register,
    handleSubmit,
    setFocus,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { identifier: '', password: '' } });

  const onSubmit = async ({ identifier, password }) => {
    // Un solo aviso de error a la vez: el anterior se retira.
    if (errorToastId) toast.dismiss(errorToastId);
    try {
      const user = await login(identifier.trim(), password);
      const destination = user.mustChangePassword
        ? '/change-password'
        : (location.state?.from ?? '/');
      navigate(destination, { replace: true });
    } catch (error) {
      const show = WARNING_CODES.has(error.code) ? toast.warning : toast.error;
      setErrorToastId(show(errorMessage(error), { title: 'No pudimos iniciar sesión' }));
      setShaking(true);
      if (error.code === 'INVALID_CREDENTIALS') {
        resetField('password');
        setFocus('password');
      }
    }
  };

  return (
    <AuthLayout
      title="Iniciar sesión"
      subtitle="Ingresa con tu usuario o correo corporativo."
    >
      <form
        className={`auth-form${shaking ? ' auth-form--shake' : ''}`}
        onSubmit={handleSubmit(onSubmit)}
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget) setShaking(false);
        }}
        noValidate
      >
        <div className="auth-form__field" style={{ '--i': 1 }}>
          <Input
            label="Usuario o correo"
            icon={UserRound}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            placeholder="usuario o correo@nexoon.co"
            error={errors.identifier?.message}
            {...register('identifier', {
              validate: (value) => value.trim() !== '' || 'Ingresa tu usuario o correo',
            })}
          />
        </div>

        <div className="auth-form__field" style={{ '--i': 2 }}>
          <PasswordInput
            label="Contraseña"
            autoComplete="current-password"
            error={errors.password?.message}
            {...register('password', { required: 'Ingresa tu contraseña' })}
          />
        </div>

        <div className="auth-form__field" style={{ '--i': 3 }}>
          <Button type="submit" size="lg" icon={LogIn} loading={isSubmitting} className="auth-form__submit">
            {isSubmitting ? 'Verificando…' : 'Ingresar'}
          </Button>
        </div>

        <p className="auth-form__help" style={{ '--i': 4 }}>
          ¿Olvidaste tu contraseña? Pide al administrador de NexCore que la restablezca.
        </p>
      </form>
    </AuthLayout>
  );
}
