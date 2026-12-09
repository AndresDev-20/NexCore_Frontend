import { useLayoutEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { scrollChildIntoView, useScrollFade } from '../../hooks/useScrollFade';
import './Tabs.css';

/**
 * Pestañas de navegación (cada pestaña es una ruta).
 * Un indicador luminoso se desliza hasta la pestaña activa.
 *
 * items: [{ to, label, icon, end? }] — `end`: activa solo con la ruta exacta
 * (para una pestaña raíz como /clients frente a /clients/pipeline).
 */
export function Tabs({ items, label = 'Secciones' }) {
  const listRef = useRef(null);
  const { pathname } = useLocation();
  const [indicator, setIndicator] = useState(null);
  useScrollFade(listRef, [items.length]);

  // Medir la pestaña activa para posicionar el indicador.
  useLayoutEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector('.tabs__link--active');
    if (!active) return;
    const measure = () =>
      setIndicator({ left: active.offsetLeft, width: active.offsetWidth });
    measure();
    // Sin mover la página (scrollIntoView también desplazaba verticalmente).
    scrollChildIntoView(list, active);
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [pathname, items.length]);

  return (
    <nav className="tabs" aria-label={label}>
      <div className="tabs__list" ref={listRef}>
        {items.map(({ to, label: text, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `tabs__link${isActive ? ' tabs__link--active' : ''}`}
          >
            {Icon && <Icon className="tabs__icon" aria-hidden="true" />}
            {text}
          </NavLink>
        ))}
        {indicator && (
          <span
            className="tabs__indicator"
            style={{ transform: `translateX(${indicator.left}px)`, width: indicator.width }}
            aria-hidden="true"
          />
        )}
      </div>
    </nav>
  );
}
