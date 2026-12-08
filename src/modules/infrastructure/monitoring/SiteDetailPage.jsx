import { ArrowLeft, CirclePause, CirclePlay, ExternalLink, Pencil, RefreshCw } from 'lucide-react';
import { Suspense, lazy, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { checkSiteNow, getSite, updateSite } from '../../../api/monitoring.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Segmented } from '../../../components/Segmented/Segmented';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDateTime } from '../../../utils/format';
import { timeAgo } from '../../notifications/notification-labels';
import { AuditHistoryCard } from '../../settings/components/audit/AuditHistoryCard';
import { useInfrastructureLookups } from '../hooks/useInfrastructureLookups';
import { RANGE_OPTIONS, SITE_STATUS, msText, pctText } from './monitoring-labels';
import { SiteFormModal } from './SiteFormModal';
import './Monitoring.css';

// Recharts se descarga solo al mostrar la gráfica (no entra en el paquete principal).
const ResponseChart = lazy(() => import('./MonitoringCharts').then((m) => ({ default: m.ResponseChart })));

const RANGE_TEXT = { '24h': 'las últimas 24 horas', '7d': 'los últimos 7 días', '30d': 'los últimos 30 días', '90d': 'los últimos 90 días', '1y': 'el último año' };

/** Ficha de un sitio monitoreado: estado, gráfica del rango, totales y últimos fallos. */
export function SiteDetailPage() {
  const { id } = useParams();
  const { user, can } = useAuth();
  const toast = useToast();
  const canManage = can('infrastructure.manage');
  const { lookups } = useInfrastructureLookups();
  const timeZone = user.company?.timezone;
  const [range, setRange] = useState('24h');
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ site: null, error: null, key: null });
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(null);
  const key = `${id}|${range}|${version}`;

  useEffect(() => {
    let active = true;
    getSite(id, range)
      .then((site) => active && setState({ site, error: null, key }))
      .catch((error) => active && setState((s) => ({ ...s, error, key })));
    return () => {
      active = false;
    };
  }, [id, range, key]);

  const reload = () => setVersion((v) => v + 1);
  const { site, error } = state;
  const loadingRange = state.key !== key;

  const run = async (label, action, success) => {
    setBusy(label);
    try {
      await action();
      if (success) toast.success(success);
      reload();
    } catch (err) {
      toast.error(errorMessage(err), { title: 'No se pudo completar' });
    } finally {
      setBusy(null);
    }
  };

  if (error && !site) {
    return (
      <div className="mon-detail">
        <BackLink />
        <Alert tone="danger" title="No se pudo abrir el sitio">
          {errorMessage(error)}
        </Alert>
      </div>
    );
  }
  if (!site) {
    return (
      <div className="mon-detail">
        <BackLink />
        <Skeleton height="120px" radius="12px" />
        <Skeleton height="300px" radius="12px" />
      </div>
    );
  }

  const status = SITE_STATUS[site.status];
  return (
    <div className="mon-detail">
      <BackLink />
      <Card>
        <div className="mon-head">
          <div className="mon-head__title">
            <h3 className="mon-head__name">
              {site.name}
              <Badge tone={status.tone} dot pulse={site.status === 'down'}>
                {status.label}
              </Badge>
            </h3>
            <p className="mon-head__meta">
              {/^https?:\/\//i.test(site.url) ? (
                <a href={site.url} target="_blank" rel="noopener noreferrer nofollow" className="infra-cell__link mon-link">
                  {site.url} <ExternalLink size={12} aria-hidden="true" />
                </a>
              ) : (
                site.url
              )}
            </p>
            <p className="mon-head__meta">
              {[site.project && `${site.project.code} · ${site.project.name}`, site.server?.name, `Cada ${site.checkIntervalMinutes === 1 ? 'minuto' : `${site.checkIntervalMinutes} minutos`}`, site.expectedStatus && `Espera ${site.expectedStatus}`]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {site.statusChangedAt && site.status !== 'paused' && (
              <p className="mon-head__meta" title={formatDateTime(site.statusChangedAt)}>
                {site.status === 'down' ? 'Caído' : 'En línea'} desde {timeAgo(site.statusChangedAt)}
              </p>
            )}
          </div>
          {canManage && (
            <div className="mon-head__actions">
              {site.isActive && (
                <Button variant="secondary" size="sm" icon={RefreshCw} loading={busy === 'check'} disabled={Boolean(busy)} onClick={() => run('check', () => checkSiteNow(site.id))}>
                  Revisar ahora
                </Button>
              )}
              <Button variant="ghost" size="sm" icon={Pencil} onClick={() => setEditing(true)} disabled={!lookups}>
                Editar
              </Button>
              <Button
                variant="ghost"
                size="sm"
                icon={site.isActive ? CirclePause : CirclePlay}
                loading={busy === 'toggle'}
                disabled={Boolean(busy)}
                onClick={() => run('toggle', () => updateSite(site.id, { isActive: !site.isActive }), site.isActive ? 'Monitoreo pausado: no se revisará ni avisará.' : 'Monitoreo reanudado.')}
              >
                {site.isActive ? 'Pausar' : 'Reanudar'}
              </Button>
            </div>
          )}
        </div>
        {site.lastCheck?.error && site.status !== 'up' && (
          <Alert tone="danger" title="Última revisión con error">
            {site.lastCheck.error} · {formatDateTime(site.lastCheck.at)}
          </Alert>
        )}
      </Card>

      <Card title="Disponibilidad y respuesta" subtitle={`Datos de ${RANGE_TEXT[site.range]}.`}>
        <div className="mon-range">
          <Segmented label="Rango" options={RANGE_OPTIONS} value={range} onChange={setRange} />
        </div>
        <dl className="mon-stats" aria-busy={loadingRange || undefined}>
          <Stat label="Disponibilidad" value={site.stats.checks ? pctText(site.stats.uptimePct) : 'Sin datos'} hint={site.stats.checks ? `${site.stats.checks} revisiones` : undefined} />
          <Stat label="Fallos" value={String(site.stats.failures)} />
          <Stat label="Respuesta promedio" value={msText(site.stats.avgMs)} hint="De las revisiones correctas" />
          <Stat label="Última revisión" value={site.lastCheck ? timeAgo(site.lastCheck.at) : 'Nunca'} hint={site.lastCheck && !site.lastCheck.error ? `${site.lastCheck.statusCode} · ${msText(site.lastCheck.responseMs)}` : undefined} />
        </dl>
        <div style={{ marginTop: 'var(--space-5)' }}>
          {loadingRange ? (
            <Skeleton height="220px" radius="10px" />
          ) : (
            <Suspense fallback={<Skeleton height="220px" radius="10px" />}>
              <ResponseChart points={site.points} granularity={site.granularity} timeZone={timeZone} />
            </Suspense>
          )}
        </div>
      </Card>

      <Card title="Últimos fallos" subtitle="De los últimos 14 días.">
        {site.recentFailures.length ? (
          <ul className="mon-failures">
            {site.recentFailures.map((f) => (
              <li key={f.at} className="mon-failures__item">
                <span>{f.error ?? (f.statusCode ? `Respondió ${f.statusCode}` : 'Sin respuesta')}</span>
                <span className="mon-failures__when">{formatDateTime(f.at)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mon-head__meta">{site.stats.checks || site.lastCheck ? 'Sin fallos registrados.' : 'Todavía no hay revisiones.'}</p>
        )}
      </Card>

      <AuditHistoryCard entityType="monitored_site" entityId={site.id} />

      <SiteFormModal
        state={editing ? { mode: 'edit', site } : null}
        lookups={lookups}
        onClose={() => setEditing(false)}
        onSaved={() => {
          setEditing(false);
          reload();
        }}
      />
    </div>
  );
}

function Stat({ label, value, hint }) {
  return (
    <div className="mon-stats__item">
      <dt className="mon-stats__label">{label}</dt>
      <dd className="mon-stats__value tabular-nums">{value}</dd>
      {hint && <dd className="mon-stats__hint">{hint}</dd>}
    </div>
  );
}

function BackLink() {
  return (
    <Link to="/infrastructure/monitoring" className="infra-detail__back">
      <ArrowLeft aria-hidden="true" /> Volver al monitoreo
    </Link>
  );
}
