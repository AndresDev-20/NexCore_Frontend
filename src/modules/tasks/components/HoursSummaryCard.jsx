import { BarChart3 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getTimeSummary } from '../../../api/tasks.api';
import { Badge } from '../../../components/Badge/Badge';
import { Card } from '../../../components/Card/Card';
import { DataTable } from '../../../components/DataTable/DataTable';
import { Select } from '../../../components/Form/Select';
import { Segmented } from '../../../components/Segmented/Segmented';
import { useToast } from '../../../hooks/useToast';
import { addDays } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { hoursText, minutesHoursText } from '../task-labels';

const GROUPS = [
  { value: 'project', label: 'Proyecto' },
  { value: 'employee', label: 'Colaborador' },
  { value: 'task', label: 'Tarea' },
  { value: 'month', label: 'Mes' },
];

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const monthLabel = (ym) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
const monthStart = (date, back = 0) => {
  const [y, m] = date.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 - back, 1));
  return d.toISOString().slice(0, 10);
};

/** Períodos rápidos calculados desde hoy (zona de la empresa). */
function periods(today) {
  return [
    { value: 'month', label: 'Este mes', from: monthStart(today), to: today },
    { value: 'last', label: 'Mes anterior', from: monthStart(today, 1), to: addDays(monthStart(today), -1) },
    { value: 'quarter', label: 'Últimos 3 meses', from: monthStart(today, 2), to: today },
    { value: 'year', label: 'Este año', from: `${today.slice(0, 4)}-01-01`, to: today },
  ];
}

/**
 * Totales de horas de los proyectos visibles por proyecto, colaborador, tarea
 * o mes, en un período. El costo (congelado al registrar) solo llega con
 * team.costs; se avisa cuando hay horas de colaboradores sin costo por hora.
 */
export function HoursSummaryCard({ lookups, today, baseCurrency, version }) {
  const toast = useToast();
  const options = periods(today);
  const [period, setPeriod] = useState('month');
  const [groupBy, setGroupBy] = useState('project');
  const [projectId, setProjectId] = useState('');
  const [state, setState] = useState({ key: null, data: null });
  const { from, to } = options.find((p) => p.value === period);
  const key = `${from}|${to}|${groupBy}|${projectId}|${version}`;

  useEffect(() => {
    let active = true;
    getTimeSummary({ groupBy, dateFrom: from, dateTo: to, ...(projectId ? { projectId } : {}) })
      .then((data) => active && setState({ key, data }))
      .catch((error) => {
        if (!active) return;
        setState({ key, data: null });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar los totales' });
      });
    return () => {
      active = false;
    };
  }, [from, to, groupBy, projectId, key, toast]);

  const loading = state.key !== key;
  const data = state.data;
  const showCost = data?.totals.cost !== undefined;

  const columns = [
    {
      key: 'label',
      header: GROUPS.find((g) => g.value === groupBy).label,
      render: (r) => {
        if (groupBy === 'month') return monthLabel(r.label);
        if (groupBy === 'task') {
          return r.id ? (
            <span className="tsk-cell">
              <Link to={`/tasks/${r.id}`} className="tsk-cell__main">
                {r.label}
              </Link>
              {r.estimatedHours && (
                <span className="tsk-cell__meta">
                  Estimadas {hoursText(r.estimatedHours)} {r.overEstimate && <Badge tone="warning">Supera lo estimado</Badge>}
                </span>
              )}
            </span>
          ) : (
            <span className="tsk-cell__none">Sin tarea</span>
          );
        }
        return <span className="tsk-cell__main">{r.label}</span>;
      },
    },
    { key: 'entries', header: 'Registros', align: 'right', render: (r) => <span className="tabular-nums">{r.entries}</span> },
    { key: 'hours', header: 'Horas', align: 'right', render: (r) => <strong className="tabular-nums">{hoursText(r.hours)}</strong> },
    { key: 'billable', header: 'Facturables', align: 'right', render: (r) => <span className="tabular-nums">{r.billableMinutes ? minutesHoursText(r.billableMinutes) : '—'}</span> },
    ...(showCost
      ? [
          {
            key: 'cost',
            header: 'Costo',
            align: 'right',
            render: (r) => (
              <span className="tsk-cell tsk-cell--end">
                <span className="tabular-nums">{formatMoney(r.cost, baseCurrency)}</span>
                {r.minutesWithoutCost > 0 && <span className="tsk-cell__meta">{minutesHoursText(r.minutesWithoutCost)} sin costo</span>}
              </span>
            ),
          },
        ]
      : []),
  ];

  return (
    <Card title="Totales" subtitle={`Del ${formatDateOnly(from)} al ${formatDateOnly(to)}`} flush>
      <div className="tsk-totals__filters">
        <div className="tsk-totals__scroll">
          <Segmented label="Período" options={options} value={period} onChange={setPeriod} />
        </div>
        <div className="tsk-totals__row">
          <div className="tsk-totals__scroll">
            <Segmented label="Agrupar por" options={GROUPS} value={groupBy} onChange={setGroupBy} />
          </div>
          <Select
            aria-label="Proyecto"
            options={[{ value: '', label: 'Todos los proyectos' }, ...(lookups?.projects ?? []).map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))]}
            value={projectId}
            onChange={(event) => setProjectId(event.target.value)}
          />
        </div>
      </div>

      {data && !loading && data.items.length > 0 && (
        <dl className="tsk-totals__summary">
          <div>
            <dt>Horas</dt>
            <dd className="tabular-nums">{hoursText(data.totals.hours)}</dd>
          </div>
          <div>
            <dt>Facturables</dt>
            <dd className="tabular-nums">{minutesHoursText(data.totals.billableMinutes)}</dd>
          </div>
          <div>
            <dt>Registros</dt>
            <dd className="tabular-nums">{data.totals.entries}</dd>
          </div>
          {showCost && (
            <div>
              <dt>Costo</dt>
              <dd className="tabular-nums">{formatMoney(data.totals.cost, baseCurrency)}</dd>
            </div>
          )}
        </dl>
      )}
      {showCost && data?.totals.minutesWithoutCost > 0 && !loading && (
        <p className="tsk-totals__note">
          {minutesHoursText(data.totals.minutesWithoutCost)} son de colaboradores sin costo por hora: el costo está incompleto.
        </p>
      )}

      <DataTable
        caption="Totales de horas"
        columns={columns}
        rows={(data?.items ?? []).map((r) => ({ ...r, key: r.id ?? 'none' }))}
        rowKey="key"
        loading={loading}
        skeletonRows={4}
        empty={{ icon: BarChart3, title: 'No hay horas en este período', description: 'Prueba con otro período o con otro proyecto.' }}
      />
    </Card>
  );
}
