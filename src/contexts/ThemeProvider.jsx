import { useCallback, useEffect, useMemo, useState } from 'react';
import { THEME_PREFERENCES, THEME_STORAGE_KEY, ThemeContext } from './theme-context';

const darkQuery = '(prefers-color-scheme: dark)';

function readStoredPreference() {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return THEME_PREFERENCES.includes(stored) ? stored : 'system';
  } catch {
    return 'system';
  }
}

function systemTheme() {
  return window.matchMedia(darkQuery).matches ? 'dark' : 'light';
}

/**
 * Gestiona el tema claro/oscuro.
 * - Guarda la preferencia en localStorage.
 * - Aplica data-theme en <html> (los tokens CSS reaccionan a él).
 * - index.html aplica el tema antes de que React cargue, para evitar parpadeos.
 */
export function ThemeProvider({ children }) {
  const [preference, setPreference] = useState(readStoredPreference);
  const [systemPref, setSystemPref] = useState(systemTheme);

  // Seguir los cambios del sistema operativo cuando la preferencia es "system".
  useEffect(() => {
    const media = window.matchMedia(darkQuery);
    const onChange = () => setSystemPref(media.matches ? 'dark' : 'light');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const theme = preference === 'system' ? systemPref : preference;

  useEffect(() => {
    const root = document.documentElement;
    if (root.dataset.theme === theme) return undefined;

    // Activa transiciones de color solo durante el cambio de tema.
    root.classList.add('is-theme-switching');
    root.dataset.theme = theme;
    const timer = window.setTimeout(() => root.classList.remove('is-theme-switching'), 500);
    return () => window.clearTimeout(timer);
  }, [theme]);

  const changePreference = useCallback((next) => {
    if (!THEME_PREFERENCES.includes(next)) return;
    setPreference(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      /* almacenamiento no disponible: el tema funciona igual en esta sesión */
    }
  }, []);

  const toggleTheme = useCallback(() => {
    changePreference(theme === 'dark' ? 'light' : 'dark');
  }, [theme, changePreference]);

  const value = useMemo(
    () => ({ theme, preference, setPreference: changePreference, toggleTheme }),
    [theme, preference, changePreference, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
