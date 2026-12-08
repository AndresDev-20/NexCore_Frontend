import {
  BarChart3,
  Building2,
  CalendarDays,
  FileSignature,
  FolderKanban,
  FolderOpen,
  History,
  LayoutDashboard,
  ListChecks,
  Server,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
  UsersRound,
  Wallet,
} from 'lucide-react';

/** Nombre e icono de cada módulo del catálogo de permisos. */
export const MODULES = {
  dashboard: { label: 'Dashboard', icon: LayoutDashboard },
  company: { label: 'Empresa', icon: Building2 },
  settings: { label: 'Configuración', icon: Settings },
  users: { label: 'Usuarios', icon: UserRound },
  roles: { label: 'Roles', icon: ShieldCheck },
  clients: { label: 'Clientes y CRM', icon: UsersRound },
  contracts: { label: 'Contratos', icon: FileSignature },
  projects: { label: 'Proyectos', icon: FolderKanban },
  tasks: { label: 'Tareas', icon: ListChecks },
  calendar: { label: 'Calendario', icon: CalendarDays },
  infrastructure: { label: 'Infraestructura', icon: Server },
  finance: { label: 'Finanzas', icon: Wallet },
  team: { label: 'Equipo', icon: Users },
  documents: { label: 'Documentos', icon: FolderOpen },
  reports: { label: 'Reportes', icon: BarChart3 },
  audit: { label: 'Auditoría', icon: History },
};

/** Orden en que se muestran los módulos (como en el menú lateral). */
export const MODULE_ORDER = [
  'dashboard', 'clients', 'contracts', 'projects', 'tasks', 'calendar', 'infrastructure',
  'finance', 'reports', 'team', 'documents', 'company', 'settings', 'users', 'roles', 'audit',
];

export function moduleInfo(key) {
  return MODULES[key] ?? { label: key, icon: Settings };
}

/** Permisos que exponen dinero o datos sensibles: se resaltan en el editor. */
export const SENSITIVE_PERMISSIONS = new Set([
  'dashboard.financial', 'projects.financial', 'infrastructure.financial', 'team.costs',
  'finance.approve', 'finance.void', 'reports.financial', 'company.update', 'roles.manage', 'users.update',
]);
