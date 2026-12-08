import { AlertOctagon, AlertTriangle, ChevronRight, Info } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatMoney } from '../../../utils/format';

const n = (count, singular, plural) => `${count} ${count === 1 ? singular : plural}`;

/**
 * Texto y destino de cada alerta del servidor (key, severity, count, amount?).
 * Los destinos que empiezan con # llevan al panel de esta misma página.
 * Las monedas sin tasa tienen su propio aviso (MissingRatesAlert).
 */
const ALERTS = {
  receivables_overdue: (a, currency) => ({
    text: `${n(a.count, 'cobro vencido', 'cobros vencidos')} por ${formatMoney(a.amount, currency)}`,
    to: '/finance/receivables',
  }),
  payables_overdue: (a, currency) => ({
    text: `${n(a.count, 'pago a proveedores vencido', 'pagos a proveedores vencidos')} por ${formatMoney(a.amount, currency)}`,
    to: '/finance/payables',
  }),
  licenses_suspended: (a) => ({ text: n(a.count, 'licencia suspendida', 'licencias suspendidas'), to: '/products/licenses' }),
  licenses_past_due: (a) => ({ text: n(a.count, 'licencia con pago vencido', 'licencias con pago vencido'), to: '/products/licenses' }),
  installations_offline: (a) => ({
    text: `${n(a.count, 'instalación de producción', 'instalaciones de producción')} sin conexión`,
    to: '/products/installations',
  }),
  deliveries_overdue: (a) => ({ text: n(a.count, 'entrega de proyecto vencida', 'entregas de proyectos vencidas'), to: '#dash-panel-deliveries' }),
  tasks_overdue: (a) => ({ text: `Tienes ${n(a.count, 'tarea vencida', 'tareas vencidas')}`, to: '/tasks' }),
  renewals_soon: (a) => ({ text: `${n(a.count, 'renovación', 'renovaciones')} en 7 días o menos`, to: '#dash-panel-renewals' }),
};

const ICONS = { danger: AlertOctagon, warning: AlertTriangle, info: Info };
const SEVERITY_TEXT = { danger: 'Urgente', warning: 'Atención', info: 'Aviso' };

function AlertLink({ to, className, children }) {
  return to.startsWith('#') ? (
    <a href={to} className={className}>
      {children}
    </a>
  ) : (
    <Link to={to} className={className}>
      {children}
    </Link>
  );
}

/** Lo que requiere atención, ya ordenado por gravedad desde el servidor. */
export function AlertsStrip({ alerts, currency }) {
  const items = alerts.filter((alert) => ALERTS[alert.key]).map((alert) => ({ ...alert, ...ALERTS[alert.key](alert, currency) }));
  if (!items.length) return null;
  return (
    <section className="dash-alerts" aria-label="Alertas">
      <ul className="dash-alerts__list">
        {items.map((alert) => {
          const Icon = ICONS[alert.severity] ?? Info;
          return (
            <li key={alert.key}>
              <AlertLink to={alert.to} className={`dash-alert dash-alert--${alert.severity}`}>
                <Icon className="dash-alert__icon" aria-hidden="true" />
                <span className="sr-only">{SEVERITY_TEXT[alert.severity]}: </span>
                <span className="dash-alert__text">{alert.text}</span>
                <ChevronRight className="dash-alert__chevron" aria-hidden="true" />
              </AlertLink>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
