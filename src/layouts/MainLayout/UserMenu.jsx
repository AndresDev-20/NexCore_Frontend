import { Building2, ChevronDown, KeyRound, LogOut } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Badge } from '../../components/Badge/Badge';
import { Modal } from '../../components/Modal/Modal';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { ChangePasswordForm } from '../../modules/auth/components/ChangePasswordForm';
import { initials } from '../../utils/text';
import './UserMenu.css';


/**
 * Menú de usuario del header: datos de la cuenta, cambio de contraseña y
 * cierre de sesión. Accesible con teclado (flechas, Escape, Tab).
 */
export function UserMenu() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [passwordModal, setPasswordModal] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const menuId = useId();

  const roleNames = user.roles.map((role) => role.name).join(', ');

  // Cerrar al hacer clic fuera o con Escape (devolviendo el foco al botón).
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  // Al abrir, el foco pasa a la primera opción.
  useEffect(() => {
    if (open) rootRef.current?.querySelector('[role="menuitem"]')?.focus();
  }, [open]);

  const handleMenuKeyDown = (event) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const items = [...rootRef.current.querySelectorAll('[role="menuitem"]')];
    const index = items.indexOf(document.activeElement);
    const next = {
      ArrowDown: (index + 1) % items.length,
      ArrowUp: (index - 1 + items.length) % items.length,
      Home: 0,
      End: items.length - 1,
    }[event.key];
    items[next]?.focus();
  };

  const openPasswordModal = () => {
    setOpen(false);
    setPasswordModal(true);
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      toast.info('Cerraste sesión correctamente.');
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className={`user-menu${open ? ' user-menu--open' : ''}`} ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className="user-menu__trigger"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
      >
        <span className="user-menu__avatar" aria-hidden="true">
          {initials(user.fullName)}
        </span>
        <span className="user-menu__identity">
          <span className="user-menu__name">{user.fullName}</span>
          <span className="user-menu__role">{roleNames}</span>
        </span>
        <ChevronDown className="user-menu__chevron" aria-hidden="true" />
      </button>

      {open && (
        <div
          id={menuId}
          className="user-menu__panel"
          role="menu"
          aria-label="Menú de usuario"
          onKeyDown={handleMenuKeyDown}
        >
          <div className="user-menu__profile">
            <span className="user-menu__avatar user-menu__avatar--lg" aria-hidden="true">
              {initials(user.fullName)}
            </span>
            <div className="user-menu__profile-text">
              <p className="user-menu__profile-name">{user.fullName}</p>
              <p className="user-menu__profile-detail">{user.email ?? `@${user.username}`}</p>
            </div>
          </div>

          <div className="user-menu__meta">
            <span className="user-menu__company">
              <Building2 aria-hidden="true" />
              {user.company.name}
            </span>
            <div className="user-menu__roles">
              {user.roles.map((role) => (
                <Badge key={role.slug} tone="primary">
                  {role.name}
                </Badge>
              ))}
            </div>
          </div>

          <div className="user-menu__items">
            <button type="button" role="menuitem" className="user-menu__item" onClick={openPasswordModal}>
              <KeyRound aria-hidden="true" />
              Cambiar contraseña
            </button>
            <button
              type="button"
              role="menuitem"
              className="user-menu__item user-menu__item--danger"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              <LogOut aria-hidden="true" />
              {loggingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}
            </button>
          </div>
        </div>
      )}

      <Modal
        open={passwordModal}
        onClose={() => setPasswordModal(false)}
        title="Cambiar contraseña"
        description="Al guardarla se cerrarán tus sesiones en otros dispositivos."
        size="sm"
      >
        {passwordModal && <ChangePasswordForm onSuccess={() => setPasswordModal(false)} />}
      </Modal>
    </div>
  );
}
