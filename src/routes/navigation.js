import {
  Scale,
  Store,
  Users2,
  BarChart3,
  CalendarClock,
  Coffee,
  Sprout,
  Coins,
  CalendarDays,
  FileSignature,
  FolderKanban,
  FolderOpen,
  LayoutDashboard,
  ListChecks,
  Package,
  Palette,
  Server,
  Settings,
  Users,
  UsersRound,
  Wallet,
} from 'lucide-react';

/**
 * Menú lateral de NexCore. Única fuente de verdad para el sidebar y las rutas
 * de los módulos.
 *
 * `permission`: el módulo solo aparece en el menú y su ruta solo se abre si el
 * usuario tiene ese permiso (el backend valida igualmente cada endpoint).
 * `null` = visible para cualquier usuario autenticado.
 * `features` describe el módulo mientras aún no está construido.
 *
 * `company` (Fase 34): bloque del menú. Nexoon es todo lo del software;
 * NexCoffe es el cultivo de café del dueño, con su propio tono. `parent`: el
 * enlace vive dentro de la ruta de otro (sus pestañas); `end`: activo solo con
 * la ruta exacta.
 */
export const NAVIGATION = [
  {
    section: 'Principal',
    items: [
      {
        path: '/',
        label: 'Dashboard',
        icon: LayoutDashboard,
        permission: 'dashboard.read',
        description: 'Visión general del estado de Nexoon.',
        features: ['Ingresos, gastos y utilidad del mes', 'Cuentas por cobrar y por pagar', 'MRR y proyectos activos', 'Alertas y renovaciones próximas'],
      },
    ],
  },
  {
    section: 'Comercial',
    items: [
      {
        path: '/clients',
        label: 'Clientes y CRM',
        icon: UsersRound,
        permission: 'clients.read',
        description: 'Clientes, contactos, prospectos y oportunidades.',
        features: ['Ficha completa del cliente', 'Prospectos y oportunidades', 'Seguimientos y reuniones', 'Historial de proyectos y pagos'],
      },
      {
        path: '/contracts',
        label: 'Contratos',
        icon: FileSignature,
        permission: 'contracts.read',
        description: 'Contratos, mantenimientos y servicios recurrentes.',
        features: ['Contratos y suscripciones', 'MRR y ARR', 'Renovaciones', 'Cobros recurrentes automáticos'],
      },
      {
        path: '/products',
        label: 'Productos y licencias',
        icon: Package,
        permission: 'products.read',
        description: 'Productos de Nexoon, sus planes y precios, instalaciones y licencias de cada cliente.',
        features: ['Planes y precios', 'Instalaciones', 'Licencias por cliente', 'Suspensión por falta de pago'],
      },
    ],
  },
  {
    section: 'Operación',
    items: [
      {
        path: '/projects',
        label: 'Proyectos',
        icon: FolderKanban,
        permission: 'projects.read',
        description: 'Productos y proyectos desarrollados por Nexoon.',
        features: ['Estados del ciclo de vida', 'Equipo y responsables', 'Costos y rentabilidad', 'Versiones y entregas'],
      },
      {
        path: '/tasks',
        label: 'Tareas',
        icon: ListChecks,
        permission: 'tasks.read',
        description: 'Tareas de los proyectos en vista Kanban y calendario.',
        features: ['Tablero Kanban', 'Responsables y prioridades', 'Tiempo invertido', 'Comentarios y archivos'],
      },
      {
        path: '/calendar',
        label: 'Calendario',
        icon: CalendarDays,
        permission: 'calendar.read',
        description: 'Entregas, reuniones, vencimientos y renovaciones.',
        features: ['Entregas y reuniones', 'Vencimientos de pagos', 'Renovaciones', 'Recordatorios'],
      },
      {
        path: '/infrastructure',
        label: 'Infraestructura',
        icon: Server,
        permission: 'infrastructure.read',
        description: 'Servidores, dominios, servicios externos y sus costos.',
        features: ['Servidores y hosting', 'Dominios y certificados', 'Distribución de costos por proyecto', 'Renovaciones'],
      },
    ],
  },
  {
    section: 'Finanzas',
    items: [
      {
        path: '/finance',
        label: 'Finanzas',
        icon: Wallet,
        permission: 'finance.read',
        description: 'Cuentas por cobrar, por pagar, pagos y flujo de caja.',
        features: ['Cuentas por cobrar y por pagar', 'Pagos y abonos', 'Flujo de caja', 'Multimoneda con tasa histórica'],
      },
      {
        path: '/reports',
        label: 'Reportes',
        icon: BarChart3,
        // Basta uno: un rol puede tener solo los reportes financieros u operativos.
        permission: ['reports.read', 'reports.financial'],
        description: 'Reportes y analítica exportables.',
        features: ['Rentabilidad por proyecto y cliente', 'Ingresos y gastos mensuales', 'Costos de infraestructura', 'Exportación a Excel y PDF'],
      },
    ],
  },
  {
    section: 'Administración',
    items: [
      {
        path: '/team',
        label: 'Equipo',
        icon: Users,
        permission: 'team.read',
        description: 'Colaboradores, cargos y horas registradas.',
        features: ['Colaboradores y cargos', 'Proyectos asignados', 'Registro de horas', 'Costo del trabajo'],
      },
      {
        path: '/documents',
        label: 'Documentos',
        icon: FolderOpen,
        permission: 'documents.read',
        description: 'Contratos, cotizaciones, comprobantes y manuales.',
        features: ['Almacenamiento privado', 'Asociados a clientes y proyectos', 'Acceso autorizado', 'Versiones'],
      },
      {
        path: '/settings',
        label: 'Configuración',
        icon: Settings,
        // Visible si puede ver al menos una pestaña de Configuración.
        permission: ['company.read', 'settings.read', 'audit.read', 'users.read', 'roles.read'],
        description: 'Empresa, monedas, categorías, roles y auditoría.',
        features: ['Datos de Nexoon', 'Monedas y tasas de cambio', 'Roles y permisos', 'Auditoría'],
      },
    ],
  },
  // Fase 35: NexCoffe en dos bloques: el levante del cultivo y la producción (cosecha y ventas).
  {
    section: 'Levante del cultivo',
    company: 'nexcoffe',
    items: [
      { path: '/coffee', label: 'Panel del café', icon: Coffee, permission: 'coffee.read', end: true, description: 'Lo invertido, lo vendido, la ganancia y cómo van los lotes.' },
      { path: '/coffee/lots', label: 'Lotes', icon: Sprout, permission: 'coffee.read', parent: '/coffee', description: 'Árboles, semilla y edad de cada lote.' },
      { path: '/coffee/investments', label: 'Gastos e inversiones', icon: Coins, permission: 'coffee.read', parent: '/coffee', description: 'Abonos, limpias, comida, secado y de dónde salió la plata.' },
      { path: '/coffee/care', label: 'Plan de labores', icon: CalendarClock, permission: 'coffee.read', parent: '/coffee', description: 'Cada cuánto toca cada labor.' },
    ],
  },
  {
    section: 'Producción',
    company: 'nexcoffe',
    items: [
      { path: '/coffee/harvest', label: 'Cosecha', icon: Scale, permission: 'coffee.read', parent: '/coffee', description: 'Los kilos de cada recolector y el pago de la semana.' },
      { path: '/coffee/pickers', label: 'Recolectores', icon: Users2, permission: 'coffee.read', parent: '/coffee', description: 'Quiénes recogen y el precio del kilo.' },
      { path: '/coffee/sales', label: 'Ventas y bodega', icon: Store, permission: 'coffee.read', parent: '/coffee', description: 'El café seco en bodega y lo vendido por arroba o carga.' },
    ],
  },
];

/** Empresas del menú (Fase 34): el encabezado de cada bloque. */
export const COMPANIES = {
  nexoon: { label: 'Nexoon', tagline: 'Software' },
  nexcoffe: { label: 'NexCoffe', tagline: 'Café' },
};

export const NAV_ITEMS = NAVIGATION.flatMap((group) =>
  group.items.map((item) => ({ ...item, section: group.section, company: group.company ?? 'nexoon' }))
);

/** Herramientas internas visibles solo en desarrollo (npm run dev). */
export const DEV_NAVIGATION = import.meta.env.DEV
  ? [
      {
        section: 'Desarrollo',
        items: [{ path: '/design-system', label: 'Sistema de diseño', icon: Palette, permission: null }],
      },
    ]
  : [];
