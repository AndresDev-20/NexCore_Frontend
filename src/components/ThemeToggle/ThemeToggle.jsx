import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';
import './ThemeToggle.css';

/** Interruptor animado entre tema claro y oscuro. */
export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const label = isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro';

  return (
    <button
      type="button"
      className={`theme-toggle ${isDark ? 'theme-toggle--dark' : 'theme-toggle--light'}`}
      onClick={toggleTheme}
      aria-label={label}
      title={label}
    >
      <span className="theme-toggle__track">
        <Sun className="theme-toggle__icon theme-toggle__icon--sun" aria-hidden="true" />
        <Moon className="theme-toggle__icon theme-toggle__icon--moon" aria-hidden="true" />
        <span className="theme-toggle__thumb" />
      </span>
    </button>
  );
}
