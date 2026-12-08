import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatNumber } from '../../utils/format';
import './Pagination.css';

/** Páginas visibles: 1 … 4 5 6 … 12 */
function getPageItems(page, totalPages) {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const pages = new Set([1, totalPages, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  return sorted.flatMap((p, i) => (i > 0 && p - sorted[i - 1] > 1 ? ['gap-' + p, p] : [p]));
}

/** Paginación a partir del `meta` que devuelve la API. */
export function Pagination({ meta, onPageChange, disabled = false }) {
  const { page, limit, total, totalPages } = meta;
  if (!totalPages) return null;

  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  return (
    <nav className="pagination" aria-label="Paginación">
      <p className="pagination__summary">
        <span className="tabular-nums">
          {formatNumber(from)}–{formatNumber(to)}
        </span>{' '}
        de <span className="tabular-nums">{formatNumber(total)}</span>
      </p>

      <div className="pagination__controls">
        <button
          type="button"
          className="pagination__button"
          onClick={() => onPageChange?.(page - 1)}
          disabled={disabled || page <= 1}
          aria-label="Página anterior"
        >
          <ChevronLeft aria-hidden="true" />
        </button>

        {getPageItems(page, totalPages).map((item) =>
          typeof item === 'string' ? (
            <span key={item} className="pagination__gap" aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              className={`pagination__button${item === page ? ' pagination__button--active' : ''}`}
              onClick={() => onPageChange?.(item)}
              disabled={disabled}
              aria-current={item === page ? 'page' : undefined}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          className="pagination__button"
          onClick={() => onPageChange?.(page + 1)}
          disabled={disabled || page >= totalPages}
          aria-label="Página siguiente"
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
