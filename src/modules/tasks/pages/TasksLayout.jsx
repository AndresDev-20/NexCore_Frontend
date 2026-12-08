import { Outlet, useLocation } from 'react-router-dom';
import { Tabs } from '../../../components/Tabs/Tabs';
import { useAuth } from '../../../hooks/useAuth';
import { TASK_TABS } from '../task-tabs';
import '../Tasks.css';

/** Módulo Tareas: encabezado, pestañas según permisos y contenido. */
export function TasksLayout() {
  const { pathname } = useLocation();
  const { can } = useAuth();
  const tabs = TASK_TABS.filter((tab) => can(tab.permission));

  return (
    <div className="tasks-page">
      <header className="tasks-page__header">
        <h2 className="tasks-page__title">Tareas</h2>
        <p className="tasks-page__subtitle">El trabajo de cada proyecto: quién lo hace, para cuándo y cuánto tiempo lleva.</p>
      </header>

      {tabs.length > 1 && <Tabs label="Secciones de Tareas" items={tabs.map((tab) => ({ to: tab.to, label: tab.label, icon: tab.icon, end: tab.end }))} />}

      <div className="tasks-page__content" key={pathname}>
        <Outlet />
      </div>
    </div>
  );
}
