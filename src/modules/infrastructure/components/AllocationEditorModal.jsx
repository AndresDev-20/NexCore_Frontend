import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { setServerAllocations } from '../../../api/infrastructure.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { addDecimal, compareDecimal, isDecimal, subtractDecimal } from '../../../utils/decimal';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatNumber, formatPercent } from '../../../utils/format';
import { AllocationBar } from './AllocationBar';

const MAX_PROJECTS = 50;
let nextKey = 0;
const newRow = (projectId = '', pct = '') => ({ key: ++nextKey, projectId, pct });

/** "33,5" → "33.5" */
const pctText = (value) => String(value ?? '').trim().replace(',', '.');

/**
 * Definir el reparto de un servidor desde una fecha (infrastructure.manage).
 * El reparto anterior se cierra el día antes; si la fecha es la misma del
 * último reparto, lo corrige. No puede empezar antes del último (no se
 * reescribe el pasado). Lo no asignado queda como costo general.
 */
export function AllocationEditorModal({ open, server, latestFrom, projects, today, onClose, onSaved }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Repartir el costo del servidor"
      description="Qué porcentaje del costo de este servidor le corresponde a cada proyecto desde una fecha."
    >
      {open && <AllocationEditor server={server} latestFrom={latestFrom} projects={projects} today={today} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function AllocationEditor({ server, latestFrom, projects, today, onCancel, onSaved }) {
  const toast = useToast();
  const current = server.allocation?.projects ?? [];
  const [effectiveFrom, setEffectiveFrom] = useState(latestFrom && latestFrom > today ? latestFrom : today);
  const [rows, setRows] = useState(() =>
    current.length ? current.map((p) => newRow(p.projectId, formatNumber(p.allocationPct, { maximumFractionDigits: 2, useGrouping: false }))) : [newRow()]
  );
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState(null);

  // Validación de cada fila y total exacto (texto decimal, nunca Number).
  const checked = rows.map((row, index) => {
    const text = pctText(row.pct);
    let pctError = null;
    if (!text) pctError = 'Escribe el porcentaje';
    else if (!isDecimal(text, 2) || text.startsWith('-')) pctError = 'Número con máximo 2 decimales';
    else if (compareDecimal(text, '0') <= 0 || compareDecimal(text, '100') > 0) pctError = 'Mayor que 0 y máximo 100';
    let projectError = null;
    if (!row.projectId) projectError = 'Elige el proyecto';
    else if (rows.findIndex((r) => r.projectId === row.projectId) !== index) projectError = 'Ese proyecto ya está en el reparto';
    return { ...row, text, pctError, projectError };
  });
  // Una fila sin proyecto ni porcentaje se ignora (quitar todas = todo como costo general).
  const isBlank = (row) => !row.projectId && !row.text;
  const relevant = checked.filter((row) => !isBlank(row));
  const total = relevant.reduce((sum, row) => (row.pctError ? sum : addDecimal(sum, row.text)), '0.00');
  const overLimit = compareDecimal(total, '100') > 0;
  const dateError = !effectiveFrom ? 'Elige la fecha' : latestFrom && effectiveFrom < latestFrom ? `Desde el ${formatDateOnly(latestFrom)} o después` : null;
  const hasErrors = Boolean(dateError) || overLimit || relevant.some((r) => r.pctError || r.projectError);
  const replacesLatest = Boolean(latestFrom) && effectiveFrom === latestFrom;

  const preview = {
    projects: relevant
      .filter((r) => !r.pctError && r.projectId && !r.projectError)
      .map((r) => {
        const project = projects.find((p) => p.id === r.projectId);
        return { projectId: r.projectId, code: project?.code ?? '', name: project?.name ?? '', allocationPct: r.text };
      }),
    unallocatedPct: overLimit ? '0.00' : subtractDecimal('100', total),
  };

  const options = (selectedId) =>
    projects
      .filter((p) => (!p.isArchived && !rows.some((r) => r.projectId === p.id && r.projectId !== selectedId)) || p.id === selectedId)
      .map((p) => ({ value: p.id, label: `${p.code} · ${p.name}${p.isArchived ? ' (archivado)' : ''}` }));

  const update = (key, patch) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const save = async (event) => {
    event.preventDefault();
    setTouched(true);
    if (hasErrors) return;
    const allocations = relevant.map((r) => ({ projectId: r.projectId, allocationPct: r.text }));
    setSaving(true);
    setServerError(null);
    try {
      const history = await setServerAllocations(server.id, { effectiveFrom, allocations });
      toast.success(allocations.length ? `Reparto guardado desde el ${formatDateOnly(effectiveFrom)}.` : `Desde el ${formatDateOnly(effectiveFrom)} todo el servidor es costo general.`);
      onSaved(history);
    } catch (error) {
      setServerError(errorMessage(error));
      setSaving(false);
    }
  };

  const showErrors = touched;

  return (
    <form className="infra-form" onSubmit={save} noValidate>
      <div className="infra-form__grid">
        <Input
          label="Rige desde"
          type="date"
          required
          min={latestFrom ?? undefined}
          value={effectiveFrom}
          onChange={(event) => setEffectiveFrom(event.target.value)}
          error={showErrors ? dateError : undefined}
          hint={
            replacesLatest
              ? 'Es la misma fecha del último reparto: lo corregirás.'
              : latestFrom
                ? `El reparto anterior quedará hasta el día antes. Los meses pasados no cambian.`
                : 'Desde esta fecha las facturas del servidor se reparten así.'
          }
        />
      </div>

      <section className="infra-form__section">
        <h4 className="infra-form__title">Proyectos</h4>
        <div className="infra-split">
          {checked.map((row) => (
            <div key={row.key} className="infra-split__row">
              <Select
                label="Proyecto"
                placeholder="Elige el proyecto"
                options={options(row.projectId)}
                value={row.projectId}
                onChange={(event) => update(row.key, { projectId: event.target.value })}
                error={showErrors && !isBlank(row) ? row.projectError : undefined}
              />
              <Input
                label="Porcentaje"
                inputMode="decimal"
                suffix="%"
                placeholder="50"
                value={row.pct}
                onChange={(event) => update(row.key, { pct: event.target.value })}
                error={showErrors && !isBlank(row) ? row.pctError : undefined}
              />
              <Button
                className="infra-split__remove"
                variant="ghost"
                size="sm"
                icon={Trash2}
                iconOnly
                title="Quitar"
                aria-label="Quitar este proyecto del reparto"
                onClick={() => setRows((list) => list.filter((r) => r.key !== row.key))}
              />
            </div>
          ))}
          <Button
            variant="secondary"
            size="sm"
            icon={Plus}
            onClick={() => setRows((list) => [...list, newRow()])}
            disabled={rows.length >= MAX_PROJECTS}
            className="infra-split__add"
          >
            Agregar proyecto
          </Button>

          <div className={`infra-split__summary${overLimit ? ' infra-split__summary--error' : ''}`} aria-live="polite">
            <div className="infra-split__totals">
              <span>
                Asignado a proyectos: <strong>{formatPercent(total, 2)}</strong>
              </span>
              <span>
                Costo general de Nexoon: <strong>{overLimit ? '—' : formatPercent(preview.unallocatedPct, 2)}</strong>
              </span>
            </div>
            <AllocationBar allocation={preview} />
            {overLimit && <span className="infra-cell__meta">La suma pasa de 100 %: baja algún porcentaje.</span>}
          </div>
        </div>
      </section>

      {relevant.length === 0 && (
        <Alert tone="info" title="Sin proyectos">
          Desde esa fecha todo el costo del servidor será costo general de Nexoon.
        </Alert>
      )}
      {serverError && (
        <Alert tone="danger" title="No se pudo guardar el reparto">
          {serverError}
        </Alert>
      )}

      <div className="infra-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" loading={saving}>
          Guardar reparto
        </Button>
      </div>
    </form>
  );
}
