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
 * columns: [{ key, header, render?(row), align?: 'left'|'right'|'center', width?, sortable? }]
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

  return (
    <div className="data-table">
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
                    <td key={column.key} className="data-table__td">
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
                    <td
                      key={column.key}
                      className={`data-table__td data-table__cell--${column.align ?? 'left'}`}
                    >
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
