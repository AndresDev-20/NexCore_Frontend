import { RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Segmented } from '../../../components/Segmented/Segmented';
import { PERIOD_PRESETS, SELECT_FILTERS, detectPreset, isSnapshot, presetRange, selectOptions } from '../report-filters';

/**
 * Barra de filtros de un reporte, generada desde el catálogo: período (rápido
 * o personalizado), listas (cliente, proveedor, proyecto, categoría,
 * colaborador) y agrupación. onChange(patch) actualiza la URL.
 * errors: { campo: mensaje } de un 422 del servidor.
 */
export function ReportFilters({ report, filters, lookups, today, errors = {}, onChange, onReset }) {
  const hasPeriod = !isSnapshot(report);
  const currentPreset = hasPeriod ? detectPreset(filters, today) : null;
  // «Personalizado» elegido a mano se mantiene aunque las fechas coincidan con otro período.
  const [customOpen, setCustomOpen] = useState(currentPreset === 'custom');
  const preset = customOpen ? 'custom' : currentPreset;
  const selects = SELECT_FILTERS.filter((f) => report.filters.includes(f.field));
  const hasFilters = Object.keys(filters).some((key) => key !== 'groupBy');

  const choosePreset = (value) => {
    if (value === 'custom') {
      setCustomOpen(true);
      // Parte del período que se ve; el servidor completa lo que falte.
      if (!filters.dateFrom) onChange(presetRange('year', today));
      return;
    }
    setCustomOpen(false);
    onChange(presetRange(value, today) ?? { dateFrom: null, dateTo: null });
  };

  return (
    <section className="rpt-filters" aria-label="Filtros del reporte">
      {hasPeriod && (
        <div className="rpt-filters__period">
          <div className="rpt-filters__presets">
            <Segmented label="Período" options={PERIOD_PRESETS} value={preset} onChange={choosePreset} />
          </div>
          {preset === 'custom' && (
            <div className="rpt-filters__dates">
              <Input
                type="date"
                label="Desde"
                value={filters.dateFrom ?? ''}
                max={filters.dateTo ?? today}
                error={errors.dateFrom}
                onChange={(e) => onChange({ dateFrom: e.target.value || null })}
              />
              <Input type="date" label="Hasta" value={filters.dateTo ?? ''} error={errors.dateTo} onChange={(e) => onChange({ dateTo: e.target.value || null })} />
            </div>
          )}
          {preset !== 'custom' && errors.dateFrom && <p className="rpt-filters__error">{errors.dateFrom}</p>}
        </div>
      )}

      {(selects.length > 0 || report.groupBy) && (
        <div className="rpt-filters__row">
          {selects.map((def) => {
            const options = selectOptions(def.field, lookups, report);
            // Sin la lista (sin permiso para verla) el filtro no se ofrece.
            if (!options.length && !filters[def.field]) return null;
            return (
              <Select
                key={def.field}
                className="rpt-filters__select"
                label={def.label}
                value={filters[def.field] ?? ''}
                error={errors[def.field]}
                options={[{ value: '', label: def.all }, ...options]}
                onChange={(e) => onChange({ [def.field]: e.target.value || null })}
              />
            );
          })}
          {report.groupBy && (
            <div className="rpt-filters__group">
              <span className="rpt-filters__label">Agrupar por</span>
              <Segmented
                label="Agrupar por"
                options={report.groupBy.options}
                value={filters.groupBy ?? report.groupBy.default}
                onChange={(value) => onChange({ groupBy: value === report.groupBy.default ? null : value })}
              />
              {errors.groupBy && <p className="rpt-filters__error">{errors.groupBy}</p>}
            </div>
          )}
        </div>
      )}

      {hasFilters && (
        <div className="rpt-filters__actions">
          <Button variant="ghost" size="sm" icon={RotateCcw} onClick={onReset}>
            Quitar filtros
          </Button>
        </div>
      )}
    </section>
  );
}
