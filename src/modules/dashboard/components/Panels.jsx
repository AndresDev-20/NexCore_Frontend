import { Activity, BadgeCheck, Flag, Globe, HandCoins, ScrollText, Server, ServerCog } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../../../components/Badge/Badge';
import { Card } from '../../../components/Card/Card';
import { Segmented } from '../../../components/Segmented/Segmented';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { daysLeftText, daysLeftTone, priceText } from '../../infrastructure/infrastructure-labels';
import { timeAgo } from '../../notifications/notification-labels';
import { describeAction, entityInfo } from '../../settings/components/audit/audit-labels';
import { joinParts, plural } from '../dashboard-labels';

/* --------------------------------- piezas --------------------------------- */

/** Fila de un panel: enlace si hay destino. */
function Row({ to, children }) {
  return to ? (
    <Link to={to} className="dash-row dash-row--link">
      {children}
    </Link>
  ) : (
    <div className="dash-row">{children}</div>
  );
}

function DaysBadge({ daysLeft }) {
  // En los paneles, «urgente» es a 7 días o menos (la misma regla del servidor).
  const tone = daysLeft < 0 ? 'danger' : daysLeft <= 7 ? 'warning' : daysLeftTone(daysLeft);
  return <Badge tone={tone}>{daysLeftText(daysLeft)}</Badge>;
}

/** «Y 4 más» cuando el panel trae solo los primeros. */
function MoreLink({ shown, total, to, label }) {
  if (total <= shown) return null;
  return (
    <Link to={to} className="dash-panel__more">
      {`Y ${total - shown} más · ${label}`}
    </Link>
  );
}

function Empty({ children }) {
  return <p className="dash-panel__empty">{children}</p>;
}

/* ------------------------------ próximas entregas ------------------------------ */

export function DeliveriesPanel({ data }) {
  return (
    <Card
      id="dash-panel-deliveries"
      className="dash-panel"
      title="Próximas entregas"
      subtitle={`Hitos pendientes vencidos o de los próximos ${data.days} días`}
      actions={data.overdue ? <Badge tone="danger">{plural(data.overdue, 'vencida')}</Badge> : null}
    >
      {data.items.length ? (
        <div className="dash-rows">
          {data.items.map((item) => (
            <Row key={item.id} to={`/projects/${item.project.id}`}>
              <Flag className="dash-row__icon" aria-hidden="true" />
              <span className="dash-row__main">
                <span className="dash-row__title">{item.title}</span>
                <span className="dash-row__meta">{`${item.project.code} · ${item.project.name} · ${formatDateOnly(item.dueDate)}`}</span>
              </span>
              <DaysBadge daysLeft={item.daysLeft} />
            </Row>
          ))}
        </div>
      ) : (
        <Empty>No hay entregas pendientes en los próximos {data.days} días.</Empty>
      )}
      <MoreLink shown={data.items.length} total={data.total} to="/projects" label="ver proyectos" />
    </Card>
  );
}

/* ------------------------------- pagos pendientes ------------------------------- */

const PAYMENT_SIDES = {
  receivables: { label: 'Por cobrar', path: '/finance/receivables', empty: 'No hay cobros vencidos ni por vencer esta semana.' },
  payables: { label: 'Por pagar', path: '/finance/payables', empty: 'No hay pagos a proveedores vencidos ni por vencer esta semana.' },
};

export function PaymentsPanel({ data, currency }) {
  const [side, setSide] = useState(() => (data.receivables.documents || !data.payables.documents ? 'receivables' : 'payables'));
  const current = data[side];
  const config = PAYMENT_SIDES[side];
  return (
    <Card className="dash-panel" title="Pagos pendientes" subtitle={`Cuentas abiertas vencidas o que vencen en ${data.days} días`}>
      <div className="dash-panel__toolbar">
        <Segmented
          label="Tipo de cuenta"
          value={side}
          onChange={setSide}
          options={Object.entries(PAYMENT_SIDES).map(([value, s]) => ({ value, label: s.label, count: data[value].documents }))}
        />
        {current.documents > 0 && <span className="dash-panel__total tabular-nums">{formatMoney(current.balanceBase, currency)}</span>}
      </div>
      {current.items.length ? (
        <div className="dash-rows">
          {current.items.map((item) => (
            <Row key={item.id} to={`${config.path}/${item.id}`}>
              <HandCoins className="dash-row__icon" aria-hidden="true" />
              <span className="dash-row__main">
                <span className="dash-row__title">{`${item.code} · ${item.party.name}`}</span>
                <span className="dash-row__meta">{joinParts([item.concept, formatDateOnly(item.dueDate)])}</span>
              </span>
              <span className="dash-row__side">
                <span className="dash-row__amount tabular-nums">{formatMoney(item.balance, item.currencyCode)}</span>
                <DaysBadge daysLeft={item.daysLeft} />
              </span>
            </Row>
          ))}
        </div>
      ) : (
        <Empty>{config.empty}</Empty>
      )}
      <MoreLink shown={current.items.length} total={current.documents} to={config.path} label={`ver cuentas ${side === 'receivables' ? 'por cobrar' : 'por pagar'}`} />
    </Card>
  );
}

/* ---------------------------------- renovaciones ---------------------------------- */

const RENEWAL_KINDS = {
  contract: { label: 'Contrato', icon: ScrollText, path: (i) => `/contracts/${i.id}` },
  server: { label: 'Servidor', icon: Server, path: (i) => `/infrastructure/servers/${i.id}` },
  domain: { label: 'Dominio', icon: Globe, path: () => '/infrastructure/domains' },
  service: { label: 'Servicio', icon: ServerCog, path: () => '/infrastructure/services' },
  license_trial: { label: 'Prueba de licencia', icon: BadgeCheck, path: (i) => `/products/licenses/${i.id}` },
};

const RENEWAL_EVENTS = {
  notice: 'Aviso de no renovación',
  end: 'Termina',
  renews: 'Se renueva',
  expires: 'Vence',
  trial_ends: 'Termina la prueba',
};

export function RenewalsPanel({ data }) {
  return (
    <Card
      id="dash-panel-renewals"
      className="dash-panel"
      title="Renovaciones"
      subtitle={`Contratos, infraestructura y pruebas de licencias de los próximos ${data.days} días`}
      actions={data.urgent ? <Badge tone="warning">{`${data.urgent} en 7 días o menos`}</Badge> : null}
    >
      {data.items.length ? (
        <div className="dash-rows">
          {data.items.map((item) => {
            const kind = RENEWAL_KINDS[item.kind] ?? RENEWAL_KINDS.service;
            const Icon = kind.icon;
            return (
              <Row key={`${item.kind}-${item.id}`} to={kind.path(item)}>
                <Icon className="dash-row__icon" aria-hidden="true" />
                <span className="dash-row__main">
                  <span className="dash-row__title">{item.name}</span>
                  <span className="dash-row__meta">
                    {joinParts([
                      kind.label,
                      `${RENEWAL_EVENTS[item.event] ?? 'Fecha'} el ${formatDateOnly(item.date)}`,
                      item.client?.name,
                      item.autoRenew ? 'renovación automática' : null,
                      priceText(item, formatMoney),
                    ])}
                  </span>
                </span>
                <DaysBadge daysLeft={item.daysLeft} />
              </Row>
            );
          })}
        </div>
      ) : (
        <Empty>Nada se renueva ni vence en los próximos {data.days} días.</Empty>
      )}
      {data.total > data.items.length && <p className="dash-panel__more dash-panel__more--plain">{`Y ${data.total - data.items.length} más en los próximos ${data.days} días`}</p>}
    </Card>
  );
}

/* -------------------------------- actividad reciente -------------------------------- */

/** Destino del registro afectado (sin enlace si se eliminó o no tiene pantalla propia). */
function activityPath({ action, entityType, entityId }) {
  if (!entityId || /\.(deleted|removed)$/.test(action)) return null;
  switch (entityType) {
    case 'project':
      return `/projects/${entityId}`;
    case 'client':
      return `/clients/${entityId}`;
    case 'receivable':
      return `/finance/receivables/${entityId}`;
    case 'payable':
      return `/finance/payables/${entityId}`;
    case 'payment':
      return `/finance/payments/${entityId}`;
    case 'financial_account':
      return `/finance/accounts/${entityId}`;
    case 'contract':
      return `/contracts/${entityId}`;
    case 'server':
      return `/infrastructure/servers/${entityId}`;
    case 'task':
      return `/tasks/${entityId}`;
    case 'document':
      return `/documents/${entityId}`;
    case 'product':
      return `/products/${entityId}`;
    case 'product_installation':
      return `/products/installations/${entityId}`;
    case 'license':
      return `/products/licenses/${entityId}`;
    default:
      return null;
  }
}

export function ActivityPanel({ data }) {
  return (
    <Card
      className="dash-panel"
      title="Actividad reciente"
      subtitle={data.scope === 'company' ? 'Lo último que se hizo en la empresa' : 'Lo último que hiciste'}
    >
      {data.items.length ? (
        <div className="dash-rows">
          {data.items.map((item) => {
            const entity = entityInfo(item.entityType);
            const Icon = entity.icon ?? Activity;
            return (
              <Row key={item.id} to={activityPath(item)}>
                <Icon className="dash-row__icon" aria-hidden="true" />
                <span className="dash-row__main">
                  <span className="dash-row__title">
                    <strong>{item.user?.fullName ?? 'El sistema'}</strong> {describeAction(item)}
                  </span>
                  <span className="dash-row__meta">{entity.label}</span>
                </span>
                <time className="dash-row__time" dateTime={item.createdAt} title={new Date(item.createdAt).toLocaleString('es-CO')}>
                  {timeAgo(item.createdAt)}
                </time>
              </Row>
            );
          })}
        </div>
      ) : (
        <Empty>{data.scope === 'company' ? 'Todavía no hay actividad registrada.' : 'Todavía no has registrado actividad.'}</Empty>
      )}
      {data.scope === 'company' && (
        <Link to="/settings/audit" className="dash-panel__more">
          Ver la auditoría completa
        </Link>
      )}
    </Card>
  );
}

/* ---------------------------------- conjunto ---------------------------------- */

/** Paneles que envió el servidor según los permisos, en una rejilla de dos columnas. */
export function DashboardPanels({ panels, currency }) {
  const { upcomingDeliveries, pendingPayments, renewals, recentActivity } = panels;
  return (
    <section className="dash-section" aria-labelledby="dash-panels-title">
      <div className="dash-section__header">
        <h2 id="dash-panels-title" className="dash-section__title">
          Pendientes y actividad
        </h2>
      </div>
      <div className="dash-panels">
        {upcomingDeliveries && <DeliveriesPanel data={upcomingDeliveries} />}
        {pendingPayments && <PaymentsPanel data={pendingPayments} currency={currency} />}
        {renewals && <RenewalsPanel data={renewals} />}
        {recentActivity && <ActivityPanel data={recentActivity} />}
      </div>
    </section>
  );
}
