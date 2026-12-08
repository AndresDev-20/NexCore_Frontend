import { AlertTriangle, BellRing, CalendarCheck, CalendarClock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getContractRenewals } from '../../../api/contracts.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { KpiCard } from '../../../components/KpiCard/KpiCard';
import { Segmented } from '../../../components/Segmented/Segmented';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly } from '../../../utils/format';
import { CONTRACT_STATUSES, daysText, daysTone } from '../contract-labels';

const HORIZONS = [
  { value: 30, label: '30 días' },
  { value: 60, label: '60 días' },
  { value: 90, label: '90 días' },
  { value: 180, label: '6 meses' },
];

/** Grupos: vencidos (el fin ya pasó), aviso próximo (hay que decidir si se renueva) y fin próximo. */
const GROUPS = [
  {
    key: 'overdue',
    title: 'Vencidos',
    subtitle: 'El fin ya pasó y siguen activos o suspendidos: renuévalos (como contrato nuevo) o termínalos.',
    test: (i) => i.isOverdue,
    tone: 'danger',
    icon: AlertTriangle,
  },
  {
    key: 'notice',
    title: 'Aviso próximo',
    subtitle: 'Decide antes de esta fecha si se renueva: después vence el plazo para avisar.',
    test: (i) => !i.isOverdue && i.nextEvent === 'notice',
    tone: 'warning',
    icon: BellRing,
  },
  {
    key: 'end',
    title: 'Terminan pronto',
    subtitle: 'El plazo de aviso ya pasó o no tienen aviso: revisa su renovación.',
    test: (i) => !i.isOverdue && i.nextEvent === 'end',
    tone: 'primary',
    icon: CalendarClock,
  },
];

/** Contratos activos o suspendidos cuyo fin o fecha límite de aviso se acerca, incluido lo vencido. */
export function ContractRenewalsPage() {
  const [days, setDays] = useState(60);
  const [state, setState] = useState({ days: null, data: null, error: null });

  useEffect(() => {
    let active = true;
    getContractRenewals({ days })
      .then((data) => active && setState({ days, data, error: null }))
      .catch((error) => active && setState({ days, data: null, error: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [days]);

  const loading = state.days !== days;
  const items = state.data?.items ?? [];
  const groups = GROUPS.map((g) => ({ ...g, items: items.filter(g.test) }));

  return (
    <>
      <div className="ctr-toolbar">
        <div className="ctr-toolbar__views">
          <Segmented label="Horizonte" options={HORIZONS} value={days} onChange={setDays} />
        </div>
        {state.data && !loading && <span className="ctr-toolbar__range">Hasta el {formatDateOnly(state.data.until)}</span>}
      </div>

      {state.error && (
        <Alert tone="danger" title="No se pudieron cargar las renovaciones">
          {state.error}
        </Alert>
      )}

      <div className="ctr-kpis">
        {groups.map((g) => (
          <KpiCard key={g.key} label={g.title} value={String(g.items.length)} icon={g.icon} tone={g.tone} loading={loading} />
        ))}
      </div>

      {loading ? (
        <Card>
          <Skeleton height="140px" />
        </Card>
      ) : items.length === 0 && !state.error ? (
        <Card>
          <EmptyState
            icon={CalendarCheck}
            title={`Ningún contrato termina ni tiene aviso en los próximos ${HORIZONS.find((h) => h.value === days).label}`}
            description="Aquí aparecen los contratos activos o suspendidos con fecha de fin."
          />
        </Card>
      ) : (
        groups
          .filter((g) => g.items.length)
          .map((g) => (
            <Card key={g.key} title={g.title} subtitle={g.subtitle} flush>
              <ul className="ctr-list">
                {g.items.map((item) => {
                  const Icon = g.icon;
                  const days = item.nextEvent === 'notice' ? item.daysToNotice : item.daysToEnd;
                  return (
                    <li key={item.id} className="ctr-list__item">
                      <span className={`ctr-list__icon ctr-list__icon--${g.tone}`} aria-hidden="true">
                        <Icon />
                      </span>
                      <span className="ctr-list__main">
                        <Link to={`/contracts/${item.id}`} className="ctr-list__name">
                          {item.code} · {item.title}
                        </Link>
                        <span className="ctr-cell__meta">
                          {[
                            item.client?.name,
                            `Fin ${formatDateOnly(item.endDate)}`,
                            item.noticeDate && `aviso hasta ${formatDateOnly(item.noticeDate)}`,
                            item.autoRenew ? `renovación automática por ${item.renewalMonths} meses` : 'renovación manual',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </span>
                      <span className="ctr-list__side">
                        <span className="tabular-nums">{formatDateOnly(item.nextDate)}</span>
                        <span className="ctr-cell__badges">
                          {item.status === 'suspended' && <Badge tone={CONTRACT_STATUSES.suspended.tone}>Suspendido</Badge>}
                          <Badge tone={daysTone(days)}>{item.nextEvent === 'notice' ? `Aviso ${daysText(days).toLowerCase()}` : days < 0 ? `Venció ${daysText(days).toLowerCase()}` : `Termina ${daysText(days).toLowerCase()}`}</Badge>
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
