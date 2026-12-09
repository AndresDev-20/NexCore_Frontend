import { ChevronDown, ChevronUp, ChevronsUpDown } from 'lucide-react';
import { EmptyState } from '../EmptyState/EmptyState';
import { Skeleton } from '../Skeleton/Skeleton';
import { Pagination } from './Pagination';
import './DataTable.css';

function SortIcon({ column, sort }) {
  if (sort?.key !== column.key) {
    return <ChevronsUpDown className="data-table__sort-icon" aria-hidden="true" />;
  }
  return sort.order === 'asc' ? (
    <ChevronUp className="data-table__sort-icon data-table__sort-icon--active" aria-hidden="true" />
  ) : (
    <ChevronDown className="data-table__sort-icon data-table__sort-icon--active" aria-hidden="true" />
  );
}

/**
 * Tabla de datos de NexCore.
 *
 * columns: [{ key, header, render?(row), align?: 'left'|'right'|'center', width?, sortable?, mobile? }]
 *   mobile (Fase 33): en el teléfono cada fila es una tarjeta; la primera
 *   columna es su título y las demás van como «Etiqueta  valor». 'title' elige
 *   otra columna como título; 'hide' la oculta en el teléfono (p. ej. datos
 *   repetidos o secundarios).
 * rows:    arreglo de registros.
 * sort:    { key, order: 'asc'|'desc' } controlado por el padre (el backend ordena).
 * pagination: `meta` tal como lo devuelve la API ({ page, totalPages, total, ... }).
 */
export function DataTable({
  columns,
  rows = [],
  rowKey = 'id',
  loading = false,
  skeletonRows = 5,
  sort,
  onSortChange,
  onRowClick,
  pagination,
  onPageChange,
  empty = { title: 'No hay registros', description: 'Cuando se creen aparecerán aquí.' },
  caption,
}) {
  const handleSort = (column) => {
    if (!column.sortable || !onSortChange) return;
    const isCurrent = sort?.key === column.key;
    const order = isCurrent && sort.order === 'asc' ? 'desc' : 'asc';
    onSortChange({ key: column.key, order });
  };

  const ariaSort = (column) => {
    if (!column.sortable) return undefined;
    if (sort?.key !== column.key) return 'none';
    return sort.order === 'asc' ? 'ascending' : 'descending';
  };

  const showEmpty = !loading && rows.length === 0;
  const titleKey = (columns.find((c) => c.mobile === 'title') ?? columns[0])?.key;
  const sortable = onSortChange ? columns.filter((c) => c.sortable) : [];
  const cellClass = (column) =>
    `data-table__td data-table__cell--${column.align ?? 'left'}${column.key === titleKey ? ' data-table__cell--title' : ''}${column.mobile === 'hide' ? ' data-table__cell--mobile-hidden' : ''}`;
  const labelOf = (column) => (typeof column.header === 'string' && column.key !== titleKey ? column.header : undefined);

  return (
    <div className="data-table">
      {/* En el teléfono no hay encabezados: el orden se elige aquí. */}
      {sortable.length > 0 && (
        <div className="data-table__mobile-sort">
          <label className="data-table__mobile-sort-label">
            <span>Ordenar por</span>
            <select
              className="data-table__mobile-sort-select"
              value={sort ? `${sort.key}:${sort.order}` : ''}
              onChange={(event) => {
                const [key, order] = event.target.value.split(':');
                if (key) onSortChange({ key, order });
              }}
            >
              {!sort && <option value="">Predeterminado</option>}
              {sortable.flatMap((column) => [
                <option key={`${column.key}:asc`} value={`${column.key}:asc`}>{`${column.header} ↑`}</option>,
                <option key={`${column.key}:desc`} value={`${column.key}:desc`}>{`${column.header} ↓`}</option>,
              ])}
            </select>
          </label>
        </div>
      )}
      <div className="data-table__scroll">
        <table className="data-table__table">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={`data-table__th data-table__cell--${column.align ?? 'left'}`}
                  style={{ width: column.width }}
                  aria-sort={ariaSort(column)}
                >
                  {column.sortable && onSortChange ? (
                    <button
                      type="button"
                      className="data-table__sort"
                      onClick={() => handleSort(column)}
                    >
                      {column.header}
                      <SortIcon column={column} sort={sort} />
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {loading &&
              Array.from({ length: skeletonRows }, (_, index) => (
                <tr key={`skeleton-${index}`} className="data-table__row">
                  {columns.map((column) => (
                    <td key={column.key} className={cellClass(column)}>
                      <Skeleton width={column.align === 'right' ? '60%' : '80%'} height="14px" />
                    </td>
                  ))}
                </tr>
              ))}

            {!loading &&
              rows.map((row, index) => (
                <tr
                  key={row[rowKey]}
                  className={`data-table__row${onRowClick ? ' data-table__row--clickable' : ''}`}
                  style={{ '--i': index }}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={
                    onRowClick
                      ? (event) => {
                          if (event.key === 'Enter') onRowClick(row);
                        }
                      : undefined
                  }
                  tabIndex={onRowClick ? 0 : undefined}
                >
                  {columns.map((column) => (
                    <td key={column.key} className={cellClass(column)} data-label={labelOf(column)}>
                      {column.render ? column.render(row) : row[column.key]}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>

        {showEmpty && <EmptyState {...empty} />}
      </div>

      {pagination && !showEmpty && (
        <Pagination meta={pagination} onPageChange={onPageChange} disabled={loading} />
      )}
    </div>
  );
}
