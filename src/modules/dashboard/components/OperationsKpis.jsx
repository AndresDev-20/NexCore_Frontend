import { BadgeCheck, Briefcase, FolderKanban, ListChecks } from 'lucide-react';
import { Link } from 'react-router-dom';
import { KpiCard } from '../../../components/KpiCard/KpiCard';
import { formatNumber } from '../../../utils/format';
import { joinParts, plural } from '../dashboard-labels';

/** Tarjeta que lleva al módulo de origen. */
function LinkedKpi({ to, title, ...props }) {
  return (
    <Link to={to} className="dash-kpi-link" aria-label={title}>
      <KpiCard {...props} />
    </Link>
  );
}

function ProjectsKpi({ data }) {
  const own = data.scope === 'own';
  return (
    <LinkedKpi
      to="/projects"
      title="Ver proyectos"
      label={own ? 'Mis proyectos activos' : 'Proyectos activos'}
      icon={FolderKanban}
      value={formatNumber(data.active)}
      hint={joinParts([`${formatNumber(data.live)} en producción o mantenimiento`, `${formatNumber(data.total)} en total`])}
    />
  );
}

function ClientsKpi({ data }) {
  return (
    <LinkedKpi
      to="/clients"
      title="Ver clientes"
      label="Clientes activos"
      icon={Briefcase}
      tone="success"
      value={formatNumber(data.active)}
      hint={joinParts([plural(data.prospects, 'prospecto'), data.inactive ? plural(data.inactive, 'inactivo') : null])}
    />
  );
}

function TasksKpi({ data }) {
  if (!data.linked) {
    return <KpiCard label="Mis tareas abiertas" icon={ListChecks} tone="neutral" value="—" hint="Tu usuario no está vinculado a un colaborador del equipo" />;
  }
  return (
    <LinkedKpi
      to="/tasks"
      title="Ver mis tareas"
      label="Mis tareas abiertas"
      icon={ListChecks}
      tone={data.overdue ? 'danger' : data.dueSoon ? 'warning' : 'primary'}
      value={formatNumber(data.open)}
      hint={
        data.open
          ? joinParts([
              data.overdue ? plural(data.overdue, 'vencida') : null,
              data.dueSoon ? `${formatNumber(data.dueSoon)} vence${data.dueSoon === 1 ? '' : 'n'} en 7 días` : null,
              data.inReview ? `${formatNumber(data.inReview)} en revisión` : null,
            ]) || 'Ninguna vence esta semana'
          : 'No tienes tareas pendientes'
      }
    />
  );
}

function LicensesKpi({ data }) {
  const { trial, active, past_due: pastDue, suspended } = data.byStatus;
  return (
    <LinkedKpi
      to="/products/licenses"
      title="Ver licencias"
      label="Licencias"
      icon={BadgeCheck}
      tone={suspended ? 'danger' : pastDue ? 'warning' : 'primary'}
      value={formatNumber(data.total)}
      hint={
        joinParts([
          `${formatNumber(active)} paga${active === 1 ? '' : 's'}`,
          trial ? `${formatNumber(trial)} en prueba` : null,
          pastDue ? `${formatNumber(pastDue)} con pago vencido` : null,
          suspended ? plural(suspended, 'suspendida') : null,
        ])
      }
    />
  );
}

const CARDS = [
  ['projects', ProjectsKpi],
  ['clients', ClientsKpi],
  ['myTasks', TasksKpi],
  ['licenses', LicensesKpi],
];

/** Indicadores operativos: solo las secciones que envió el servidor. */
export function OperationsKpis({ operations }) {
  const cards = CARDS.filter(([key]) => operations[key]);
  if (!cards.length) return null;
  return (
    <section className="dash-section" aria-labelledby="dash-operations-title">
      <h2 id="dash-operations-title" className="dash-section__title">
        Operación
      </h2>
      <div className="dash-kpis" style={{ '--dash-cols': cards.length }} data-count={cards.length}>
        {cards.map(([key, Card]) => (
          <Card key={key} data={operations[key]} />
        ))}
      </div>
    </section>
  );
}

/** Mientras carga: cuatro indicadores con skeleton. */
export function OperationsKpisLoading() {
  return (
    <section className="dash-section" aria-busy="true" aria-label="Cargando indicadores">
      <div className="dash-kpis" style={{ '--dash-cols': 4 }} data-count={4}>
        {Array.from({ length: 4 }, (_, index) => (
          <KpiCard key={index} label="Cargando…" loading />
        ))}
      </div>
    </section>
  );
}
