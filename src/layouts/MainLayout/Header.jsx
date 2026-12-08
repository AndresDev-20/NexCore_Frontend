import { Menu } from 'lucide-react';
import { ThemeToggle } from '../../components/ThemeToggle/ThemeToggle';
import { NotificationBell } from './NotificationBell';
import { UserMenu } from './UserMenu';
import './Header.css';

/** Barra superior: título de la página actual y acciones globales. */
export function Header({ title, section, mobileOpen, onOpenMenu }) {
  return (
    <header className="app-header">
      <button
        type="button"
        className="app-header__menu"
        onClick={onOpenMenu}
        aria-label="Abrir menú"
        aria-expanded={mobileOpen}
      >
        <Menu aria-hidden="true" />
      </button>

      <div className="app-header__heading">
        {section && <span className="app-header__section">{section}</span>}
        <h1 key={title} className="app-header__title">
          {title}
        </h1>
      </div>

      <div className="app-header__actions">
        <ThemeToggle />
        <NotificationBell />
        <UserMenu />
      </div>
    </header>
  );
}
