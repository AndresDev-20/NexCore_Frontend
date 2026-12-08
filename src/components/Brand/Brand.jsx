import './Brand.css';

/**
 * Marca de NexCore: emblema "NC" (recortado del logo oficial) + wordmark.
 * Imágenes en public/brand/ (96 px y 192 px para pantallas de alta densidad).
 *
 * @param {'md'|'lg'} size
 * @param {boolean} compact  Solo el emblema (sidebar colapsado).
 * @param {boolean} tagline  Muestra "Centro de operaciones de Nexoon".
 */
export function Brand({ size = 'md', compact = false, tagline = false }) {
  const classes = ['brand', `brand--${size}`, compact && 'brand--compact']
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes}>
      <span className="brand__mark">
        <img
          className="brand__image"
          src="/brand/nexcore-mark-96.png"
          srcSet="/brand/nexcore-mark-96.png 1x, /brand/nexcore-mark-192.png 2x"
          alt={compact ? 'NexCore' : ''}
          width="96"
          height="96"
          decoding="async"
        />
      </span>

      {!compact && (
        <span className="brand__text">
          <span className="brand__name">
            Nex<span className="brand__name-accent">Core</span>
          </span>
          {tagline && <span className="brand__tagline">Centro de operaciones de Nexoon</span>}
        </span>
      )}
    </div>
  );
}
