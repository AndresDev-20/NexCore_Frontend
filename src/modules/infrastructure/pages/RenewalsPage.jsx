import { AlertTriangle, CalendarCheck, CalendarClock, CalendarRange, Clock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getRenewals } from '../../../api/infrastructure.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { KpiCard } from '../../../components/KpiCard/KpiCard';
import { Segmented } from '../../../components/Segmented/Segmented';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { ASSET_STATUSES, RENEWAL_KINDS, daysLeftText, daysLeftTone, priceText, serviceType } from '../infrastructure-labels';

const HORIZONS = [
  { value: 30, label: '30 días' },
  { value: 60, label: '60 días' },
  { value: 90, label: '90 días' },
  { value: 180, label: '6 meses' },
];

/** Grupos por cercanía de la fecha (el último llega hasta el horizonte elegido). */
const groupsFor = (days) => [
  { key: 'overdue', title: 'Vencidos', subtitle: 'Ya pasó su fecha y siguen vigentes: renuévalos o cancélalos.', test: (d) => d < 0, tone: 'danger', icon: AlertTriangle },
  { key: 'week', title: 'Próximos 7 días', subtitle: 'Revisa el pago o la renovación automática.', test: (d) => d >= 0 && d <= 7, tone: 'warning', icon: Clock },
  { key: 'month', title: 'En 8 a 30 días', test: (d) => d > 7 && d <= 30, tone: 'primary', icon: CalendarClock },
  ...(days > 30 ? [{ key: 'later', title: `En 31 a ${days} días`, test: (d) => d > 30, tone: 'neutral', icon: CalendarRange }] : []),
];

/** Enlace de cada elemento: el servidor abre su ficha; dominios y servicios, su listado filtrado. */
function itemLink(item) {
  const kind = RENEWAL_KINDS[item.kind];
  return item.kind === 'server' ? `${kind.path}/${item.id}` : `${kind.path}?search=${encodeURIComponent(item.name)}`;
}

/** Renovaciones próximas: servidores, dominios y servicios que vencen o se renuevan, incluido lo vencido. */
export function RenewalsPage() {
  const { can } = useAuth();
  const canSeeCosts = can('infrastructure.financial');
  const [days, setDays] = useState(60);
  const [state, setState] = useState({ days: null, data: null, error: null });

  useEffect(() => {
    let active = true;
    getRenewals({ days })
      .then((data) => active && setState({ days, data, error: null }))
      .catch((error) => active && setState({ days, data: null, error: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [days]);

  const loading = state.days !== days;
  const items = state.data?.items ?? [];
  const groups = groupsFor(days).map((group) => ({ ...group, items: items.filter((i) => group.test(i.daysLeft)) }));

  return (
    <>
      <div className="infra-toolbar">
        <div className="infra-toolbar__views">
          <Segmented label="Horizonte" options={HORIZONS} value={days} onChange={setDays} />
        </div>
        {state.data && !loading && (
          <span className="infra-toolbar__range">
            Hasta el {formatDateOnly(state.data.until)}
          </span>
        )}
      </div>

      {state.error && (
        <Alert tone="danger" title="No se pudieron cargar las renovaciones">
          {state.error}
        </Alert>
      )}

      <div className="infra-kpis">
        {groups.map((group) => (
          <KpiCard
            key={group.key}
            label={group.title}
            value={String(group.items.length)}
            icon={group.icon}
            tone={group.tone}
            loading={loading}
          />
        ))}
      </div>

      {loading ? (
        <Card>
          <Skeleton height="160px" />
        </Card>
      ) : items.length === 0 && !state.error ? (
        <Card>
          <EmptyState
            icon={CalendarCheck}
            title={`Nada por renovar en los próximos ${HORIZONS.find((h) => h.value === days).label}`}
            description="Aquí aparecen los servidores, dominios y servicios con fecha de renovación o vencimiento."
          />
        </Card>
      ) : (
        groups
          .filter((group) => group.items.length)
          .map((group) => (
            <Card key={group.key} title={group.title} subtitle={group.subtitle} flush>
              <ul className="infra-renewals">
                {group.items.map((item) => {
                  const kind = RENEWAL_KINDS[item.kind];
                  const Icon = item.kind === 'service' ? serviceType(item.serviceType).icon : kind.icon;
                  const price = canSeeCosts ? priceText(item, formatMoney) : null;
                  return (
                    <li key={`${item.kind}-${item.id}`} className="infra-renewals__item">
                      <span className={`infra-renewals__icon infra-renewals__icon--${group.tone}`} aria-hidden="true">
                        <Icon />
                      </span>
                      <span className="infra-renewals__main">
                        <Link to={itemLink(item)} className="infra-renewals__name">
                          {item.name}
                        </Link>
                        <span className="infra-cell__meta">
                          {[item.kind === 'service' ? serviceType(item.serviceType).label : kind.label, item.autoRenew ? 'Renovación automática' : 'Renovación manual', price]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </span>
                      <span className="infra-renewals__when">
                        <span className="tabular-nums">{formatDateOnly(item.date)}</span>
                        <span className="infra-cell__badges">
                          {item.status === 'suspended' && <Badge tone={ASSET_STATUSES.suspended.tone}>Suspendido</Badge>}
                          <Badge tone={daysLeftTone(item.daysLeft)}>{daysLeftText(item.daysLeft)}</Badge>
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ))
      )}
    </>
  );
}
