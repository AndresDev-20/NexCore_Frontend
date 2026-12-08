import './Button.css';

/**
 * Botón base de NexCore.
 *
 * @param {'primary'|'secondary'|'ghost'|'danger'} variant
 * @param {'sm'|'md'|'lg'} size
 * @param {import('react').ComponentType} icon  Icono de lucide-react a la izquierda.
 * @param {boolean} loading  Muestra spinner y bloquea el botón.
 * @param {boolean} iconOnly Botón cuadrado solo con icono (requiere aria-label).
 */
export function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  loading = false,
  iconOnly = false,
  type = 'button',
  className = '',
  disabled,
  children,
  ...props
}) {
  const classes = [
    'button',
    `button--${variant}`,
    `button--${size}`,
    iconOnly && 'button--icon-only',
    loading && 'button--loading',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <span className="button__spinner" aria-hidden="true" />
      ) : (
        Icon && <Icon className="button__icon" aria-hidden="true" />
      )}
      {!iconOnly && <span className="button__label">{children}</span>}
    </button>
  );
}
