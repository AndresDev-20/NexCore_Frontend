import { Activity, Globe, Plus, RefreshCw, Server, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { checkDomainSsl, getMonitoringOverview, listSiteCandidates } from '../../../api/monitoring.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DataTable } from '../../../components/DataTable/DataTable';
import { KpiCard } from '../../../components/KpiCard/KpiCard';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatDateTime } from '../../../utils/format';
import { timeAgo } from '../../notifications/notification-labels';
import { useInfrastructureLookups } from '../hooks/useInfrastructureLookups';
import { SITE_STATUS, agentStatusOf, msText, pctText, sslDaysText, sslStatusOf } from './monitoring-labels';
import { SiteFormModal } from './SiteFormModal';
import { UsageMeter } from './UsageMeter';
import './Monitoring.css';

const REFRESH_MS = 60_000;

/**
 * Panel de monitoreo (Fase 29, tarea 29.6): sitios, servidores y certificados
 * con datos reales. Se actualiza cada minuto mientras la pestaña está visible.
 */
export function MonitoringPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { can } = useAuth();
  const canManage = can('infrastructure.manage');
  const { lookups } = useInfrastructureLookups();
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ data: null, error: null, loadedAt: null });
  const [form, setForm] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [checking, setChecking] = useState(null);

  useEffect(() => {
    let active = true;
    getMonitoringOverview()
      .then((data) => active && setState({ data, error: null, loadedAt: new Date() }))
      .catch((error) => active && setState((s) => ({ ...s, error })));
    return () => {
      active = false;
    };
  }, [version]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') setVersion((v) => v + 1);
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  const refresh = () => setVersion((v) => v + 1);

  const openCreate = () => {
    setForm({ mode: 'create' });
    listSiteCandidates()
      .then(setCandidates)
      .catch(() => setCandidates([]));
  };

  const checkSsl = async (domain) => {
    setChecking(domain.id);
    try {
      const result = await checkDomainSsl(domain.id);
      toast.success(`${result.name}: ${sslStatusOf(result.ssl).label.toLowerCase()}.`);
      refresh();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo revisar el certificado' });
    } finally {
      setChecking(null);
    }
  };

  const { data, error, loadedAt } = state;
  if (error && !data) {
    return (
      <Alert tone="danger" title="No se pudo cargar el monitoreo">
        {errorMessage(error)}{' '}
        <Button variant="ghost" size="sm" onClick={refresh}>
          Reintentar
        </Button>
      </Alert>
    );
  }

  const loading = !data;
  const s = data?.summary;

  const siteColumns = [
    {
      key: 'status',
      header: 'Estado',
      render: (site) => (
        <Badge tone={SITE_STATUS[site.status].tone} dot pulse={site.status === 'down'}>
          {SITE_STATUS[site.status].label}
        </Badge>
      ),
    },
    {
      key: 'name',
      header: 'Sitio',
      render: (site) => (
        <span className="infra-cell">
          <span className="infra-cell__main">{site.name}</span>
          <span className="infra-cell__meta mon-url">{site.url}</span>
        </span>
      ),
    },
    {
      key: 'last',
      header: 'Última revisión',
      render: (site) =>
        site.lastCheck ? (
          <span className="infra-cell">
            <span className="tabular-nums">{site.lastCheck.error ?? `${site.lastCheck.statusCode} · ${msText(site.lastCheck.responseMs)}`}</span>
            <span className="infra-cell__meta" title={formatDateTime(site.lastCheck.at)}>
              {timeAgo(site.lastCheck.at)}
            </span>
          </span>
        ) : (
          <span className="infra-cell__none">{site.status === 'paused' ? 'Pausado' : 'Sin revisiones aún'}</span>
        ),
    },
    {
      key: 'uptime',
      header: 'Disponibilidad 24 h',
      align: 'right',
      render: (site) =>
        site.last24h?.checks ? (
          <span className="infra-cell infra-cell--end">
            <span className="tabular-nums">{pctText(site.last24h.uptimePct)}</span>
            <span className="infra-cell__meta">{`${site.last24h.checks} revisiones · ${msText(site.last24h.avgMs)}`}</span>
          </span>
        ) : (
          <span className="infra-cell__none">Sin datos</span>
        ),
    },
  ];

  const serverColumns = [
    {
      key: 'agent',
      header: 'Agente',
      render: (server) => {
        const status = agentStatusOf(server.monitor);
        return (
          <Badge tone={status.tone} dot pulse={server.monitor?.status === 'silent'}>
            {status.label}
          </Badge>
        );
      },
    },
    {
      key: 'name',
      header: 'Servidor',
      render: (server) => (
        <span className="infra-cell">
          <span className="infra-cell__main">{server.name}</span>
          {server.monitor?.lastReportAt && (
            <span className="infra-cell__meta" title={formatDateTime(server.monitor.lastReportAt)}>
              Último reporte {timeAgo(server.monitor.lastReportAt)}
            </span>
          )}
        </span>
      ),
    },
    {
      key: 'usage',
      header: 'Uso actual',
      render: (server) =>
        server.latest ? (
          <div className="mon-meters">
            <UsageMeter compact label="CPU" value={server.latest.cpuPct} threshold={server.monitor.thresholds.cpuAlertPct} />
            <UsageMeter compact label="Memoria" value={server.latest.memoryPct} threshold={server.monitor.thresholds.memoryAlertPct} />
            <UsageMeter compact label="Disco" value={server.latest.diskPct} threshold={server.monitor.thresholds.diskAlertPct} />
          </div>
        ) : (
          <span className="infra-cell__none">{server.monitor ? 'Sin reportes aún' : 'Instala el agente para ver datos'}</span>
        ),
    },
  ];

  const domainColumns = [
    { key: 'name', header: 'Dominio', render: (domain) => <span className="infra-cell__main">{domain.name}</span> },
    {
      key: 'state',
      header: 'Certificado',
      render: (domain) => {
        const status = sslStatusOf(domain.ssl);
        return (
          <span className="infra-cell">
            <Badge tone={status.tone} dot>
              {status.label}
            </Badge>
            {domain.ssl?.error && domain.ssl.state !== 'ok' && <span className="infra-cell__meta">{domain.ssl.error}</span>}
          </span>
        );
      },
    },
    {
      key: 'validTo',
      header: 'Vencimiento',
      render: (domain) =>
        domain.ssl?.validTo ? (
          <span className="infra-cell">
            <span>{formatDateOnly(domain.ssl.validTo.slice(0, 10))}</span>
            <span className="infra-cell__meta">{sslDaysText(domain.ssl)}</span>
          </span>
        ) : (
          <span className="infra-cell__none">—</span>
        ),
    },
    {
      key: 'issuer',
      header: 'Emisor',
      render: (domain) => (domain.ssl?.issuer ? <span className="infra-cell__meta">{domain.ssl.issuer}</span> : <span className="infra-cell__none">—</span>),
    },
  ];
  if (canManage) {
    domainColumns.push({
      key: 'actions',
      header: '',
      align: 'right',
      render: (domain) => (
        <Button variant="ghost" size="sm" icon={RefreshCw} loading={checking === domain.id} disabled={Boolean(checking)} onClick={() => checkSsl(domain)}>
          Revisar
        </Button>
      ),
    });
  }

  return (
    <div className="mon-page">
      <div className="mon-page__toolbar">
        <p className="mon-page__note">
          Solo datos reales: lo que no se ha revisado o no tiene agente aparece «sin datos».
          {loadedAt && <span className="mon-page__updated"> Actualizado {timeAgo(loadedAt)}.</span>}
        </p>
        <Button variant="ghost" size="sm" icon={RefreshCw} onClick={refresh}>
          Actualizar
        </Button>
      </div>

      <div className="mon-kpis">
        <KpiCard
          label="Sitios en línea"
          icon={Globe}
          loading={loading}
          tone={s?.sites.down ? 'danger' : 'success'}
          value={s ? `${s.sites.up} de ${s.sites.total}` : ''}
          hint={s ? (s.sites.down ? `${s.sites.down} caído${s.sites.down === 1 ? '' : 's'}` : s.sites.unknown ? `${s.sites.unknown} sin datos` : 'Todos responden') : undefined}
        />
        <KpiCard
          label="Servidores reportando"
          icon={Server}
          loading={loading}
          tone={s?.servers.silent || s?.servers.alerting ? 'danger' : 'primary'}
          value={s ? `${s.servers.reporting} de ${s.servers.total}` : ''}
          hint={
            s
              ? [s.servers.silent && `${s.servers.silent} sin reportar`, s.servers.alerting && `${s.servers.alerting} sobre el umbral`, s.servers.waiting && `${s.servers.waiting} esperando su primer reporte`, s.servers.withoutAgent && `${s.servers.withoutAgent} sin agente`].filter(Boolean).join(' · ') || 'Todos reportando'
              : undefined
          }
        />
        <KpiCard
          label="Certificados vigentes"
          icon={ShieldCheck}
          loading={loading}
          tone={s?.certificates.problems ? 'danger' : s?.certificates.expiring ? 'warning' : 'success'}
          value={s ? `${s.certificates.ok} de ${s.certificates.total}` : ''}
          hint={
            s
              ? [s.certificates.expiring && `${s.certificates.expiring} por vencer`, s.certificates.problems && `${s.certificates.problems} con problemas`, s.certificates.unchecked && `${s.certificates.unchecked} sin revisar`].filter(Boolean).join(' · ') || 'Todos al día'
              : undefined
          }
        />
      </div>

      <Card
        title="Sitios"
        subtitle="Disponibilidad y tiempo de respuesta de las URL de producción, revisadas por NexCore."
        flush
        actions={
          canManage && (
            <Button size="sm" icon={Plus} onClick={openCreate} disabled={!lookups}>
              Monitorear un sitio
            </Button>
          )
        }
      >
        <DataTable
          caption="Sitios monitoreados"
          columns={siteColumns}
          rows={data?.sites ?? []}
          loading={loading}
          skeletonRows={3}
          onRowClick={(site) => navigate(`/infrastructure/monitoring/sites/${site.id}`)}
          empty={{ icon: Activity, title: 'Aún no hay sitios monitoreados', description: canManage ? 'Agrega las URL de producción para saber si están en línea.' : 'Quien administra la infraestructura puede agregarlos.' }}
        />
      </Card>

      <Card title="Servidores" subtitle="Métricas que envía el agente instalado en cada servidor (cada 5 minutos)." flush>
        <DataTable
          caption="Servidores monitoreados"
          columns={serverColumns}
          rows={data?.servers ?? []}
          loading={loading}
          skeletonRows={3}
          onRowClick={(server) => navigate(`/infrastructure/servers/${server.id}`)}
          empty={{ icon: Server, title: 'No hay servidores', description: 'Registra los servidores en la pestaña Servidores.' }}
        />
      </Card>

      <Card title="Certificados HTTPS" subtitle="Se revisan cada 12 horas. Avisa a 14 y 3 días del vencimiento." flush>
        <DataTable
          caption="Certificados de los dominios"
          columns={domainColumns}
          rows={data?.domains ?? []}
          loading={loading}
          skeletonRows={3}
          empty={{ icon: ShieldCheck, title: 'No hay dominios activos', description: 'Registra los dominios en la pestaña Dominios.' }}
        />
      </Card>

      <SiteFormModal
        state={form}
        lookups={lookups}
        candidates={candidates}
        onClose={() => setForm(null)}
        onSaved={(site) => {
          setForm(null);
          navigate(`/infrastructure/monitoring/sites/${site.id}`);
        }}
      />
    </div>
  );
}
