import { useLayoutEffect, useRef, useState } from 'react';
import { scrollChildIntoView, useScrollFade } from '../../hooks/useScrollFade';
import './Segmented.css';

/**
 * Control segmentado (elegir una opción entre pocas).
 * options: [{ value, label, icon?, count? }]
 *
 * Fase 33: si no caben (teléfono), las opciones se desplazan de lado con un
 * desvanecido que avisa que hay más, y la activa siempre queda a la vista. El
 * fondo de la opción activa se mide (como en las pestañas), así cada opción
 * ocupa lo que necesita su texto.
 */
export function Segmented({ options, value, onChange, label }) {
  const ref = useRef(null);
  const activeIndex = Math.max(0, options.findIndex((option) => option.value === value));
  const [thumb, setThumb] = useState(null);
  useScrollFade(ref, [options.length]);

  useLayoutEffect(() => {
    const el = ref.current;
    const active = el?.querySelectorAll('.segmented__option')[activeIndex];
    if (!active) return undefined;
    const measure = () => setThumb({ left: active.offsetLeft, width: active.offsetWidth });
    measure();
    scrollChildIntoView(el, active);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(el);
    return () => observer?.disconnect();
  }, [activeIndex, options]);

  return (
    <div className="segmented" ref={ref} role="radiogroup" aria-label={label}>
      {thumb && (
        <span className="segmented__thumb" aria-hidden="true" style={{ transform: `translateX(${thumb.left}px)`, width: thumb.width }} />
      )}
      {options.map(({ value: optionValue, label: text, icon: Icon, count }) => (
        <button
          key={optionValue}
          type="button"
          role="radio"
          aria-checked={optionValue === value}
          className={`segmented__option${optionValue === value ? ' segmented__option--active' : ''}`}
          onClick={() => onChange(optionValue)}
        >
          {Icon && <Icon className="segmented__icon" aria-hidden="true" />}
          {text}
          {count !== undefined && <span className="segmented__count">{count}</span>}
        </button>
      ))}
    </div>
  );
}
