import './Switch.css';

/**
 * Interruptor accesible (role="switch").
 * @param {boolean} checked
 * @param {(next: boolean) => void} onChange
 * @param {boolean} busy  Muestra estado de espera mientras se guarda.
 */
export function Switch({ checked, onChange, disabled = false, busy = false, label, title }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={title}
      className={`switch${checked ? ' switch--on' : ''}${busy ? ' switch--busy' : ''}`}
      disabled={disabled || busy}
      onClick={() => onChange(!checked)}
    >
      <span className="switch__thumb" />
    </button>
  );
}
