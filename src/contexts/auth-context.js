import { createContext } from 'react';

/**
 * status:
 *  - 'loading'        → comprobando si hay una sesión (al abrir la app)
 *  - 'authenticated'  → hay usuario
 *  - 'anonymous'      → no hay sesión
 */
export const AuthContext = createContext(null);
