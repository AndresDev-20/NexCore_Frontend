import './Card.css';

/**
 * Contenedor base de contenido.
 *
 * @param {string} title       Título opcional del encabezado.
 * @param {string} subtitle    Texto secundario bajo el título.
 * @param {import('react').ReactNode} actions  Botones a la derecha del encabezado.
 * @param {import('react').ReactNode} footer   Pie de la tarjeta.
 * @param {boolean} interactive Eleva la tarjeta al pasar el ratón.
 * @param {boolean} flush       Sin relleno en el cuerpo (tablas, listas).
 */
export function Card({
  title,
  subtitle,
  actions,
  footer,
  interactive = false,
  flush = false,
  className = '',
  children,
  ...props
}) {
  const classes = ['card', interactive && 'card--interactive', flush && 'card--flush', className]
    .filter(Boolean)
    .join(' ');

  const hasHeader = title || subtitle || actions;

  return (
    <section className={classes} {...props}>
      {hasHeader && (
        <header className="card__header">
          <div className="card__heading">
            {title && <h3 className="card__title">{title}</h3>}
            {subtitle && <p className="card__subtitle">{subtitle}</p>}
          </div>
          {actions && <div className="card__actions">{actions}</div>}
        </header>
      )}
      <div className="card__body">{children}</div>
      {footer && <footer className="card__footer">{footer}</footer>}
    </section>
  );
}
