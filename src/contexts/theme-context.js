import { createContext } from 'react';

/** Preferencias posibles. "system" sigue el modo del sistema operativo. */
export const THEME_PREFERENCES = ['light', 'dark', 'system'];
export const THEME_STORAGE_KEY = 'nexcore-theme';

export const ThemeContext = createContext(null);
