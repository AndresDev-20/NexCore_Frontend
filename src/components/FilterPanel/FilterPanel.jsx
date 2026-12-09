import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import { Children, useId, useState } from 'react';
import './FilterPanel.css';

/**
 * Filtros secundarios plegables en el teléfono (Fase 33). En tablet y
 * computador se ven siempre, igual que antes (el botón no aparece). En el
 * teléfono quedan detrás de «Filtros» con cuántos hay activos, para que la
 * lista no quede debajo de cinco selectores.
 *
 * className: las clases del contenedor de los filtros (su disposición de siempre).
 */
export function FilterPanel({ activeCount = 0, className = '', children, label = 'Filtros' }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={`filter-panel${open ? ' filter-panel--open' : ''}`}>
      <button type="button" className="filter-panel__toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
        <SlidersHorizontal className="filter-panel__icon" aria-hidden="true" />
        <span>{label}</span>
        {activeCount > 0 && <span className="filter-panel__count">{activeCount}</span>}
        <ChevronDown className="filter-panel__chevron" aria-hidden="true" />
      </button>
      <div id={id} className={`filter-panel__content ${className}`.trim()}>
        {children}
      </div>
    </div>
  );
}

/**
 * Barra de filtros (Fase 33): el primer hijo (el buscador) siempre se ve; en
 * el teléfono el resto queda detrás de «Filtros» con cuántos hay activos. En
 * tablet y computador es el mismo contenedor de siempre (className) y el botón
 * no ocupa lugar.
 */
export function FilterBar({ activeCount = 0, className = '', children, label = 'Filtros' }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const [first, ...rest] = Children.toArray(children);
  if (!rest.length) return <div className={className}>{first}</div>;
  return (
    <div id={id} className={`${className} filter-bar${open ? ' filter-bar--open' : ''}`.trim()}>
      {first}
      <button type="button" className="filter-panel__toggle filter-bar__toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
        <SlidersHorizontal className="filter-panel__icon" aria-hidden="true" />
        <span>{label}</span>
        {activeCount > 0 && <span className="filter-panel__count">{activeCount}</span>}
        <ChevronDown className="filter-panel__chevron" aria-hidden="true" />
      </button>
      {rest}
    </div>
  );
}
