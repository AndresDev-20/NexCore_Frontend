/* Archivo de configuración de rutas, no de componentes: la recarga en caliente
   (fast refresh) de React no aplica aquí. */
/* eslint-disable react-refresh/only-export-components */
import { Outlet, createBrowserRouter } from 'react-router-dom';
import { MainLayout } from '../layouts/MainLayout/MainLayout';
import { ChangePasswordPage } from '../modules/auth/pages/ChangePasswordPage';
import { LoginPage } from '../modules/auth/pages/LoginPage';
import { AuditPage } from '../modules/settings/pages/AuditPage';
import { CatalogsPage } from '../modules/settings/pages/CatalogsPage';
import { CompanyPage } from '../modules/settings/pages/CompanyPage';
import { CurrenciesPage } from '../modules/settings/pages/CurrenciesPage';
import { PreferencesPage } from '../modules/settings/pages/PreferencesPage';
import { RolesPage } from '../modules/settings/pages/RolesPage';
import { TeamPage } from '../modules/team/pages/TeamPage';
import { ClientsLayout } from '../modules/clients/pages/ClientsLayout';
import { ClientsPage } from '../modules/clients/pages/ClientsPage';
import { ClientDetailPage } from '../modules/clients/pages/ClientDetailPage';
import { PipelinePage } from '../modules/clients/pages/PipelinePage';
import { AgendaPage } from '../modules/clients/pages/AgendaPage';
import { ProjectsPage } from '../modules/projects/pages/ProjectsPage';
import { FinanceLayout } from '../modules/finance/pages/FinanceLayout';
import { FinanceSummaryPage } from '../modules/finance/pages/FinanceSummaryPage';
import { AccountsPage } from '../modules/finance/pages/AccountsPage';
import { AccountDetailPage } from '../modules/finance/pages/AccountDetailPage';
import { VendorsPage } from '../modules/finance/pages/VendorsPage';
import { DocumentsPage } from '../modules/finance/pages/DocumentsPage';
import { DocumentDetailPage } from '../modules/finance/pages/DocumentDetailPage';
import { PaymentsPage } from '../modules/finance/pages/PaymentsPage';
import { ExpensesPage } from '../modules/finance/pages/ExpensesPage';
import { PaymentDetailPage } from '../modules/finance/pages/PaymentDetailPage';
import { ProjectDetailPage } from '../modules/projects/pages/ProjectDetailPage';
import { InfrastructureLayout } from '../modules/infrastructure/pages/InfrastructureLayout';
import { ContractsLayout } from '../modules/contracts/pages/ContractsLayout';
import { ChargesPage } from '../modules/contracts/pages/ChargesPage';
import { ContractRenewalsPage } from '../modules/contracts/pages/ContractRenewalsPage';
import { ContractsPage } from '../modules/contracts/pages/ContractsPage';
import { ContractDetailPage } from '../modules/contracts/pages/ContractDetailPage';
import { ProductsLayout } from '../modules/products/pages/ProductsLayout';
import { ProductsPage } from '../modules/products/pages/ProductsPage';
import { ProductDetailPage } from '../modules/products/pages/ProductDetailPage';
import { InstallationsPage } from '../modules/products/pages/InstallationsPage';
import { InstallationDetailPage } from '../modules/products/pages/InstallationDetailPage';
import { LicensesPage } from '../modules/products/pages/LicensesPage';
import { LicenseDetailPage } from '../modules/products/pages/LicenseDetailPage';
import { TasksLayout } from '../modules/tasks/pages/TasksLayout';
import { DashboardPage } from '../modules/dashboard/pages/DashboardPage';
import { CoffeeLayout } from '../modules/coffee/pages/CoffeeLayout';
import { CoffeePanelPage } from '../modules/coffee/pages/CoffeePanelPage';
import { LotsPage } from '../modules/coffee/pages/LotsPage';
import { LotDetailPage } from '../modules/coffee/pages/LotDetailPage';
import { InvestmentsPage } from '../modules/coffee/pages/InvestmentsPage';
import { CarePlanPage } from '../modules/coffee/pages/CarePlanPage';
import { HarvestPage } from '../modules/coffee/pages/HarvestPage';
import { PickersPage } from '../modules/coffee/pages/PickersPage';
import { SalesPage } from '../modules/coffee/pages/SalesPage';
import { ReportsLayout } from '../modules/reports/pages/ReportsLayout';
import { ReportsCatalogPage } from '../modules/reports/pages/ReportsCatalogPage';
import { ReportViewerPage } from '../modules/reports/pages/ReportViewerPage';
import { NotificationsPage } from '../modules/notifications/pages/NotificationsPage';
import { NotificationPreferencesPage } from '../modules/notifications/pages/NotificationPreferencesPage';
import { DocumentsLayout } from '../modules/documents/pages/DocumentsLayout';
import { CalendarPage } from '../modules/calendar/pages/CalendarPage';
import { DocumentsPage as DocumentsListPage } from '../modules/documents/pages/DocumentsPage';
import { DocumentDetailPage as DocumentFilePage } from '../modules/documents/pages/DocumentDetailPage';
import { TasksPage } from '../modules/tasks/pages/TasksPage';
import { TaskBoardPage } from '../modules/tasks/pages/TaskBoardPage';
import { TaskDetailPage } from '../modules/tasks/pages/TaskDetailPage';
import { TaskHoursPage } from '../modules/tasks/pages/TaskHoursPage';
import { TaskCalendarPage } from '../modules/tasks/pages/TaskCalendarPage';
import { RenewalsPage } from '../modules/infrastructure/pages/RenewalsPage';
import { CostsPage } from '../modules/infrastructure/pages/CostsPage';
import { ServersPage } from '../modules/infrastructure/pages/ServersPage';
import { ServerDetailPage } from '../modules/infrastructure/pages/ServerDetailPage';
import { DomainsPage } from '../modules/infrastructure/pages/DomainsPage';
import { ServicesPage } from '../modules/infrastructure/pages/ServicesPage';
import { UsersPage } from '../modules/settings/pages/UsersPage';
import { SettingsLayout } from '../modules/settings/pages/SettingsLayout';
import { SETTINGS_TABS } from '../modules/settings/settings-tabs';
import { DesignSystemPage } from '../modules/system/pages/DesignSystemPage';
import { ModulePlaceholderPage } from '../modules/system/pages/ModulePlaceholderPage';
import { NotFoundPage } from '../modules/system/pages/NotFoundPage';
import { PublicOnly, RequireAuth, RequirePasswordChange, RequirePermission } from './guards';
import { NAV_ITEMS } from './navigation';
import { MonitoringPage } from '../modules/infrastructure/monitoring/MonitoringPage';
import { SiteDetailPage } from '../modules/infrastructure/monitoring/SiteDetailPage';

/**
 * Rutas de NexCore.
 * Cada módulo reemplazará su ModulePlaceholderPage cuando se construya.
 * `handle.title` lo usa el header y el título de la pestaña.
 *
 *   /login             → solo sin sesión
 *   /change-password   → solo con sesión y cambio de contraseña pendiente
 *   resto              → con sesión (RequireAuth) dentro del layout principal
 */
/** Componente de cada pestaña de Configuración. */
const SETTINGS_PAGES = {
  company: CompanyPage,
  preferences: PreferencesPage,
  users: UsersPage,
  roles: RolesPage,
  currencies: CurrenciesPage,
  catalogs: CatalogsPage,
  audit: AuditPage,
};

const settingsRoute = (item) => ({
  path: 'settings',
  element: <SettingsLayout />,
  handle: { title: item.label, section: item.section },
  children: SETTINGS_TABS.map((tab) => {
    const Page = SETTINGS_PAGES[tab.path];
    return {
      path: tab.path,
      element: (
        <RequirePermission permission={tab.permission}>
          <Page />
        </RequirePermission>
      ),
      handle: { title: item.label, section: item.section },
    };
  }),
});

/** Módulo de una sola página protegido por su permiso de lectura. */
const pageRoute = (Page) => (item) => ({
  path: item.path.slice(1),
  element: (
    <RequirePermission permission={item.permission}>
      <Page />
    </RequirePermission>
  ),
  handle: { title: item.label, section: item.section },
});

/** Clientes y CRM: layout con pestañas (Clientes · Embudo · Agenda) y ficha del cliente. */
const clientsRoute = (item) => ({
  path: 'clients',
  element: (
    <RequirePermission permission={item.permission}>
      <ClientsLayout />
    </RequirePermission>
  ),
  handle: { title: item.label, section: item.section },
  children: [
    { index: true, element: <ClientsPage />, handle: { title: item.label, section: item.section } },
    { path: 'pipeline', element: <PipelinePage />, handle: { title: 'Embudo comercial', section: item.section } },
    { path: 'agenda', element: <AgendaPage />, handle: { title: 'Agenda comercial', section: item.section } },
    { path: ':id', element: <ClientDetailPage />, handle: { title: 'Ficha del cliente', section: item.section } },
  ],
});

/** Proyectos: listado y ficha de cada proyecto. */
const projectsRoute = (item) => ({
  path: 'projects',
  element: (
    <RequirePermission permission={item.permission}>
      <Outlet />
    </RequirePermission>
  ),
  handle: { title: item.label, section: item.section },
  children: [
    { index: true, element: <ProjectsPage />, handle: { title: item.label, section: item.section } },
    { path: ':id', element: <ProjectDetailPage />, handle: { title: 'Ficha del proyecto', section: item.section } },
  ],
});

/** Finanzas: layout con pestañas (Resumen, Cuentas con su extracto y Proveedores; el resto llega en la Fase 14). */
const financeRoute = (item) => ({
  path: 'finance',
  element: (
    <RequirePermission permission={item.permission}>
      <FinanceLayout />
    </RequirePermission>
  ),
  handle: { title: item.label, section: item.section },
  children: [
    { index: true, element: <FinanceSummaryPage />, handle: { title: 'Resumen financiero', section: item.section } },
    { path: 'receivables', element: <DocumentsPage kind="receivable" />, handle: { title: 'Cuentas por cobrar', section: item.section } },
    { path: 'receivables/:id', element: <DocumentDetailPage kind="receivable" />, handle: { title: 'Cuenta por cobrar', section: item.section } },
    { path: 'payables', element: <DocumentsPage kind="payable" />, handle: { title: 'Cuentas por pagar', section: item.section } },
    { path: 'payables/:id', element: <DocumentDetailPage kind="payable" />, handle: { title: 'Cuenta por pagar', section: item.section } },
    { path: 'expenses', element: <ExpensesPage />, handle: { title: 'Gastos', section: item.section } },
    { path: 'payments', element: <PaymentsPage />, handle: { title: 'Pagos', section: item.section } },
    { path: 'payments/:id', element: <PaymentDetailPage />, handle: { title: 'Pago', section: item.section } },
    { path: 'accounts', element: <AccountsPage />, handle: { title: 'Cuentas', section: item.section } },
    { path: 'accounts/:id', element: <AccountDetailPage />, handle: { title: 'Extracto de la cuenta', section: item.section } },
    { path: 'vendors', element: <VendorsPage />, handle: { title: 'Proveedores', section: item.section } },
  ],
});

/**
 * Infraestructura (Fase 16): layout con pestañas. Renovaciones es la pestaña
 * inicial; Costos exige además infrastructure.financial.
 */
const infrastructureRoute = (item) => ({
  path: 'infrastructure',
  element: (
    <RequirePermission permission={item.permission}>
      <InfrastructureLayout />
    </RequirePermission>
  ),
  handle: { title: item.label, section: item.section },
  children: [
    { index: true, element: <RenewalsPage />, handle: { title: 'Renovaciones próximas', section: item.section } },
    { path: 'servers', element: <ServersPage />, handle: { title: 'Servidores', section: item.section } },
    { path: 'servers/:id', element: <ServerDetailPage />, handle: { title: 'Ficha del servidor', section: item.section } },
    { path: 'domains', element: <DomainsPage />, handle: { title: 'Dominios', section: item.section } },
    { path: 'services', element: <ServicesPage />, handle: { title: 'Servicios', section: item.section } },
    // Monitoreo (Fase 29): panel y ficha de cada sitio.
    { path: 'monitoring', element: <MonitoringPage />, handle: { title: 'Monitoreo', section: item.section } },
    { path: 'monitoring/sites/:id', element: <SiteDetailPage />, handle: { title: 'Sitio monitoreado', section: item.section } },
    {
      path: 'costs',
      element: (
        <RequirePermission permission="infrastructure.financial">
          <CostsPage />
        </RequirePermission>
      ),
      handle: { title: 'Costos de infraestructura', section: item.section },
    },
  ],
});

/**
 * Contratos (Fase 18): layout con pestañas. Contratos es la pestaña inicial;
 * Cobros (vista previa y generación) y Renovaciones.
 */
const contractsRoute = (item) => ({
  path: 'contracts',
  element: (
    <RequirePermission permission={item.permission}>
      <ContractsLayout />
    </RequirePermission>
  ),
  handle: { title: item.label, section: item.section },
  children: [
    { index: true, element: <ContractsPage />, handle: { title: 'Contratos', section: item.section } },
    { path: 'charges', element: <ChargesPage />, handle: { title: 'Cobros recurrentes', section: item.section } },
    { path: 'renewals', element: <ContractRenewalsPage />, handle: { title: 'Renovaciones de contratos', section: item.section } },
    { path: ':id', element: <ContractDetailPage />, handle: { title: 'Ficha del contrato', section: item.section } },
  ],
});

/** Reportes (Fase 28): catálogo y visor de cada reporte (/reports/:key, filtros en la URL). */
const reportsRoute = (item) => ({
  path: 'reports',
  element: (
    <RequirePermission permission={item.permission}>
      <ReportsLayout />
    </RequirePermission>
  ),
  handle: { title: item.label, section: item.section },
  children: [
    { index: true, element: <ReportsCatalogPage />, handle: { title: 'Reportes', section: item.section } },
    { path: ':key', element: <ReportViewerPage />, handle: { title: 'Reporte', section: item.section } },
  ],
});

/** Productos y licencias (Fase 24): layout con pestañas; Productos es la inicial. */
const productsRoute = (item) => ({
  path: 'products',
  element: (
    <RequirePermission permission={item.permission}>
      <ProductsLayout />
    </RequirePermission>
  ),
  handle: { title: item.label, section: item.section },
  children: [
    { index: true, element: <ProductsPage />, handle: { title: 'Productos', section: item.section } },
    {
      path: 'licenses',
      element: (
        <RequirePermission permission="licenses.read">
          <LicensesPage />
        </RequirePermission>
      ),
      handle: { title: 'Licencias', section: item.section },
    },
    {
      path: 'licenses/:id',
      element: (
        <RequirePermission permission="licenses.read">
          <LicenseDetailPage />
        </RequirePermission>
      ),
      handle: { title: 'Ficha de la licencia', section: item.section },
    },
    { path: 'installations', element: <InstallationsPage />, handle: { title: 'Instalaciones', section: item.section } },
    { path: 'installations/:id', element: <InstallationDetailPage />, handle: { title: 'Ficha de la instalación', section: item.section } },
    { path: ':id', element: <ProductDetailPage />, handle: { title: 'Ficha del producto', section: item.section } },
  ],
});

/** Tareas (Fase 20): layout con pestañas; la Lista es la pestaña inicial. */
const tasksRoute = (item) => ({
  path: 'tasks',
  element: (
    <RequirePermission permission={item.permission}>
      <TasksLayout />
    </RequirePermission>
  ),
  handle: { title: item.label, section: item.section },
  children: [
    { index: true, element: <TasksPage />, handle: { title: 'Tareas', section: item.section } },
    { path: 'board', element: <TaskBoardPage />, handle: { title: 'Tablero de tareas', section: item.section } },
    { path: 'calendar', element: <TaskCalendarPage />, handle: { title: 'Calendario de tareas', section: item.section } },
    { path: 'hours', element: <TaskHoursPage />, handle: { title: 'Horas', section: item.section } },
    { path: ':id', element: <TaskDetailPage />, handle: { title: 'Detalle de la tarea', section: item.section } },
  ],
});

/** Documentos (Fase 22): lista y detalle con versiones. */
const documentsRoute = (item) => ({
  path: 'documents',
  element: (
    <RequirePermission permission={item.permission}>
      <DocumentsLayout />
    </RequirePermission>
  ),
  handle: { title: item.label, section: item.section },
  children: [
    { index: true, element: <DocumentsListPage />, handle: { title: 'Documentos', section: item.section } },
    { path: ':id', element: <DocumentFilePage />, handle: { title: 'Documento', section: item.section } },
  ],
});

/** Dashboard: por ahora la página de «En construcción» y, en desarrollo, el avance del plan. */
const dashboardRoute = (item) => ({
  index: true,
  element: (
    <RequirePermission permission={item.permission}>
      <DashboardPage />
    </RequirePermission>
  ),
  handle: { title: item.label, section: item.section },
});

/** NexCoffe (Fase 34): el cultivo de café del dueño, con sus pestañas. */
// Fase 35: el menú parte NexCoffe en «Levante del cultivo» y «Producción»; el encabezado dice NexCoffe en todas sus pantallas.
const COFFEE_SECTION = 'NexCoffe';
const coffeeRoute = (item) => ({
  path: 'coffee',
  element: (
    <RequirePermission permission={item.permission}>
      <CoffeeLayout />
    </RequirePermission>
  ),
  handle: { title: 'NexCoffe', section: COFFEE_SECTION },
  children: [
    { index: true, element: <CoffeePanelPage />, handle: { title: 'Panel del café', section: COFFEE_SECTION } },
    { path: 'lots', element: <LotsPage />, handle: { title: 'Lotes', section: COFFEE_SECTION } },
    { path: 'lots/:id', element: <LotDetailPage />, handle: { title: 'Ficha del lote', section: COFFEE_SECTION } },
    { path: 'harvest', element: <HarvestPage />, handle: { title: 'Cosecha', section: COFFEE_SECTION } },
    { path: 'pickers', element: <PickersPage />, handle: { title: 'Recolectores', section: COFFEE_SECTION } },
    { path: 'sales', element: <SalesPage />, handle: { title: 'Ventas y bodega', section: COFFEE_SECTION } },
    { path: 'investments', element: <InvestmentsPage />, handle: { title: 'Gastos e inversiones', section: COFFEE_SECTION } },
    { path: 'care', element: <CarePlanPage />, handle: { title: 'Plan de labores', section: COFFEE_SECTION } },
  ],
});

/** Módulos ya construidos; el resto muestra ModulePlaceholderPage. */
const BUILT_MODULES = {
  '/': dashboardRoute,
  '/documents': documentsRoute,
  '/calendar': pageRoute(CalendarPage),
  '/settings': settingsRoute,
  '/team': pageRoute(TeamPage),
  '/clients': clientsRoute,
  '/projects': projectsRoute,
  '/finance': financeRoute,
  '/infrastructure': infrastructureRoute,
  '/contracts': contractsRoute,
  '/products': productsRoute,
  '/tasks': tasksRoute,
  '/reports': reportsRoute,
  '/coffee': coffeeRoute,
};

// Los enlaces con `parent` (p. ej. las pestañas de NexCoffe) viven dentro de la ruta de su módulo.
const moduleRoutes = NAV_ITEMS.filter((item) => !item.parent).map((item) => BUILT_MODULES[item.path]?.(item) ?? ({
  ...(item.path === '/' ? { index: true } : { path: item.path.slice(1) }),
  element: (
    <RequirePermission permission={item.permission}>
      <ModulePlaceholderPage module={item} />
    </RequirePermission>
  ),
  handle: { title: item.label, section: item.section },
}));

const devRoutes = import.meta.env.DEV
  ? [
      {
        path: 'design-system',
        element: <DesignSystemPage />,
        handle: { title: 'Sistema de diseño', section: 'Desarrollo' },
      },
    ]
  : [];

export const router = createBrowserRouter([
  {
    element: <PublicOnly />,
    children: [{ path: '/login', element: <LoginPage /> }],
  },
  {
    element: <RequirePasswordChange />,
    children: [{ path: '/change-password', element: <ChangePasswordPage /> }],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        path: '/',
        element: <MainLayout />,
        children: [
          ...moduleRoutes,
          // Avisos (Fase 22): la bandeja de cada usuario; no exige permiso extra.
          { path: 'notifications', element: <NotificationsPage />, handle: { title: 'Avisos', section: 'Principal' } },
          // Preferencias de avisos (Fase 29): cada usuario las suyas; el pie de los correos lleva aquí.
          { path: 'notifications/preferences', element: <NotificationPreferencesPage />, handle: { title: 'Preferencias de avisos', section: 'Principal' } },
          ...devRoutes,
          { path: '*', element: <NotFoundPage />, handle: { title: 'Página no encontrada' } },
        ],
      },
    ],
  },
]);
