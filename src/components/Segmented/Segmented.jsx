import './Segmented.css';

/**
 * Control segmentado (elegir una opción entre pocas).
 * options: [{ value, label, icon?, count? }]
 */
export function Segmented({ options, value, onChange, label }) {
  const activeIndex = Math.max(0, options.findIndex((option) => option.value === value));

  return (
    <div
      className="segmented"
      role="radiogroup"
      aria-label={label}
      style={{ '--segments': options.length, '--active': activeIndex }}
    >
      <span className="segmented__thumb" aria-hidden="true" />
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
