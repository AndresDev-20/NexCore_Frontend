import { LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { useAuth } from '../../../hooks/useAuth';
import { AuthLayout } from '../components/AuthLayout';
import { ChangePasswordForm } from '../components/ChangePasswordForm';

/** Cambio de contraseña obligatorio (primer ingreso o contraseña restablecida). */
export function ChangePasswordPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <AuthLayout
      title="Crea tu nueva contraseña"
      subtitle={`Hola ${user.fullName}. Por seguridad debes cambiar la contraseña inicial antes de continuar.`}
    >
      <ChangePasswordForm
        autoFocus
        submitLabel="Guardar y continuar"
        onSuccess={() => navigate('/', { replace: true })}
        secondaryAction={
          <Button variant="ghost" icon={LogOut} className="auth-form__submit" onClick={logout}>
            Cerrar sesión
          </Button>
        }
      />
    </AuthLayout>
  );
}
