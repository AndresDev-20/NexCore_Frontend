import { Building2, Coins, History, ShieldCheck, SlidersHorizontal, Tags, UsersRound } from 'lucide-react';

/**
 * Pestañas de Configuración. Cada una exige su permiso de lectura; la sección
 * aparece en el menú si el usuario puede ver al menos una.
 */
export const SETTINGS_TABS = [
  { path: 'company', label: 'Empresa', icon: Building2, permission: 'company.read' },
  { path: 'preferences', label: 'Preferencias', icon: SlidersHorizontal, permission: 'company.read' },
  { path: 'users', label: 'Usuarios', icon: UsersRound, permission: 'users.read' },
  { path: 'roles', label: 'Roles', icon: ShieldCheck, permission: 'roles.read' },
  { path: 'currencies', label: 'Monedas', icon: Coins, permission: 'settings.read' },
  { path: 'catalogs', label: 'Catálogos', icon: Tags, permission: 'settings.read' },
  { path: 'audit', label: 'Auditoría', icon: History, permission: 'audit.read' },
];
