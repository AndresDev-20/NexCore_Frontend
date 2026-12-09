import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { formatNumber } from '../../../utils/format';
import { cellText, compareRows, isNegativeCell, isNumericColumn } from '../report-format';

/** Filas que se dibujan de una vez; el resto con «Mostrar más» (un reporte puede traer miles). */
const PAGE = 100;

/**
 * Tabla de cualquier reporte: columnas tipadas del servidor, orden al hacer
 * clic en el encabezado (sin orden, el del servidor), fila de totales al pie.
 */
export function ReportTable({ report }) {
  const { columns, rows, totals, baseCurrency } = report;
  const [sort, setSort] = useState(null); // { key, direction: 'asc' | 'desc' }
  const [visible, setVisible] = useState(PAGE);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const column = columns.find((c) => c.key === sort.key);
    const factor = sort.direction === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => factor * compareRows(column, a, b));
  }, [rows, columns, sort]);

  const toggleSort = (key) => {
    setSort((current) => {
      if (!current || current.key !== key) return { key, direction: isNumericColumn(columns.find((c) => c.key === key)) ? 'desc' : 'asc' };
      if (current.direction === 'desc') return { key, direction: 'asc' };
      return null; // tercer clic: vuelve al orden del servidor
    });
  };

  const shown = sorted.slice(0, visible);
  const sortIcon = (key) => {
    if (sort?.key !== key) return <ArrowUpDown aria-hidden="true" className="rpt-table__sort-icon rpt-table__sort-icon--idle" />;
    return sort.direction === 'asc' ? <ArrowUp aria-hidden="true" className="rpt-table__sort-icon" /> : <ArrowDown aria-hidden="true" className="rpt-table__sort-icon" />;
  };

  return (
    <div className="rpt-table">
      <div className="rpt-table__scroll" tabIndex={0} aria-label={`Tabla del reporte ${report.title}`}>
        <table className="rpt-table__table">
          <thead>
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={isNumericColumn(column) ? 'rpt-table__num' : undefined}
                  aria-sort={sort?.key === column.key ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  <button type="button" className="rpt-table__sort" onClick={() => toggleSort(column.key)}>
                    {column.label}
                    {sortIcon(column.key)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((row, index) => (
              <tr key={row.id ?? `${index}`}>
                {columns.map((column, i) => (
                  <td
                    key={column.key}
                    data-label={i === 0 ? undefined : column.label}
                    className={[isNumericColumn(column) && 'rpt-table__num', isNegativeCell(column, row) && 'rpt-table__neg', i === 0 && 'rpt-table__first'].filter(Boolean).join(' ') || undefined}
                  >
                    {cellText(column, row, baseCurrency)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {totals && (
            <tfoot>
              <tr>
                {columns.map((column, i) => {
                  const value = totals[column.key];
                  const empty = value === null || value === undefined || value === '';
                  return (
                    <td key={column.key} data-label={i === 0 ? undefined : column.label} className={[isNumericColumn(column) && 'rpt-table__num', isNegativeCell(column, totals) && 'rpt-table__neg', i === 0 && 'rpt-table__first'].filter(Boolean).join(' ') || undefined}>
                      {empty ? '' : column.type === 'text' || column.type === 'month' ? String(value) : cellText(column, totals, baseCurrency)}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <div className="rpt-table__footer">
        <span>
          {rows.length > shown.length
            ? `Mostrando ${formatNumber(shown.length)} de ${formatNumber(rows.length)} filas`
            : `${formatNumber(rows.length)} ${rows.length === 1 ? 'fila' : 'filas'}`}
          {sort ? ' · ordenadas por la tabla' : ''}
        </span>
        {rows.length > shown.length && (
          <Button variant="secondary" size="sm" onClick={() => setVisible((n) => n + PAGE * 5)}>
            Mostrar más
          </Button>
        )}
      </div>
    </div>
  );
}
