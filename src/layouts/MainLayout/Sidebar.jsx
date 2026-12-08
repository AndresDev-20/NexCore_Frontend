import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Brand } from '../../components/Brand/Brand';
import { useAuth } from '../../hooks/useAuth';
import { DEV_NAVIGATION, NAVIGATION } from '../../routes/navigation';
import './Sidebar.css';

/**
 * Grupos visibles para el usuario: solo los módulos cuyo permiso tiene y solo
 * las secciones que conservan al menos un módulo. `order` es el índice global
 * de cada enlace para la animación de entrada escalonada.
 */
function visibleGroups(can) {
  let order = 0;
  return [...NAVIGATION, ...DEV_NAVIGATION]
    .map((group) => ({
      ...group,
      items: group.items
        .filter((item) => can(item.permission))
        .map((item) => ({ ...item, order: (order += 1) })),
    }))
    .filter((group) => group.items.length > 0);
}

/** Menú lateral con secciones, indicador animado y modo colapsado. */
export function Sidebar({ collapsed, mobileOpen, onToggleCollapsed, onNavigate }) {
  const { can } = useAuth();
  const groups = useMemo(() => visibleGroups(can), [can]);

  const classes = ['sidebar', collapsed && 'sidebar--collapsed', mobileOpen && 'sidebar--open']
    .filter(Boolean)
    .join(' ');

  // Tooltip con posición fija: no lo recorta el scroll del menú colapsado.
  const [tooltip, setTooltip] = useState(null);

  const showTooltip = (event, label) => {
    if (!collapsed) return;
    const rect = event.currentTarget.getBoundingClientRect();
    setTooltip({ label, top: rect.top + rect.height / 2 });
  };
  const hideTooltip = () => setTooltip(null);

  const tooltipHandlers = (label) => ({
    onMouseEnter: (event) => showTooltip(event, label),
    onFocus: (event) => showTooltip(event, label),
    onMouseLeave: hideTooltip,
    onBlur: hideTooltip,
  });

  return (
    <aside className={classes} aria-label="Navegación principal">
      <div className="sidebar__header">
        <Brand compact={collapsed} />
        <button
          type="button"
          className="sidebar__close"
          onClick={onNavigate}
          aria-label="Cerrar menú"
        >
          <X aria-hidden="true" />
        </button>
      </div>

      <nav className="sidebar__nav">
        {groups.map((group) => (
          <div key={group.section} className="sidebar__section">
            <p className="sidebar__section-title">{group.section}</p>
            <ul className="sidebar__list">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.path} className="sidebar__item" style={{ '--i': item.order }}>
                    <NavLink
                      to={item.path}
                      end={item.path === '/'}
                      className={({ isActive }) =>
                        `sidebar__link${isActive ? ' sidebar__link--active' : ''}`
                      }
                      onClick={onNavigate}
                      aria-label={collapsed ? item.label : undefined}
                      {...tooltipHandlers(item.label)}
                    >
                      <span className="sidebar__indicator" aria-hidden="true" />
                      <Icon className="sidebar__icon" aria-hidden="true" />
                      <span className="sidebar__label">{item.label}</span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="sidebar__footer">
        <button
          type="button"
          className="sidebar__collapse"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? 'Expandir menú' : 'Colapsar menú'}
          aria-expanded={!collapsed}
          {...tooltipHandlers('Expandir menú')}
        >
          {collapsed ? (
            <PanelLeftOpen className="sidebar__icon" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="sidebar__icon" aria-hidden="true" />
          )}
          <span className="sidebar__label">Colapsar menú</span>
        </button>
        <p className="sidebar__version">NexCore v0.1 · {import.meta.env.MODE}</p>
      </div>

      {collapsed && tooltip && (
        <span
          key={tooltip.label}
          className="sidebar__tooltip"
          style={{ top: tooltip.top }}
          role="tooltip"
        >
          {tooltip.label}
        </span>
      )}
    </aside>
  );
}
