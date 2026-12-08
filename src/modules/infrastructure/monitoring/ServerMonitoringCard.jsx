import { Activity, KeyRound, Power, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { Suspense, lazy, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { getServerMonitoring, issueAgentCredentials, updateServerMonitoring } from '../../../api/monitoring.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { Input } from '../../../components/Form/Input';
import { Modal } from '../../../components/Modal/Modal';
import { Segmented } from '../../../components/Segmented/Segmented';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDateTime, formatNumber } from '../../../utils/format';
import { applyServerErrors } from '../../../utils/forms';
import { timeAgo } from '../../notifications/notification-labels';
import { AgentInstallModal } from './AgentInstallModal';
import { METRIC_LABELS, RANGE_OPTIONS, agentStatusOf, uptimeText } from './monitoring-labels';
import { UsageMeter } from './UsageMeter';
import './Monitoring.css';

// Recharts se descarga solo al mostrar las gráficas (no entra en el paquete principal).
const UsageChart = lazy(() => import('./MonitoringCharts').then((m) => ({ default: m.UsageChart })));

/**
 * Monitoreo de un servidor (Fase 29, tarea 29.6), en su ficha: estado del
 * agente, uso actual, gráficas del rango y, con infrastructure.manage,
 * credencial, umbrales y activación. Sin agente o sin reportes: sin datos.
 */
export function ServerMonitoringCard({ server }) {
  const { user, can } = useAuth();
  const toast = useToast();
  const canManage = can('infrastructure.manage');
  const timeZone = user.company?.timezone;
  const [range, setRange] = useState('24h');
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ data: null, error: null, key: null });
  const [install, setInstall] = useState(null);
  const [dialog, setDialog] = useState(null); // 'rotate' | 'thresholds' | 'disable'
  const [busy, setBusy] = useState(false);
  const key = `${server.id}|${range}|${version}`;

  useEffect(() => {
    let active = true;
    getServerMonitoring(server.id, range)
      .then((data) => active && setState({ data, error: null, key }))
      .catch((error) => active && setState((s) => ({ ...s, error, key })));
    return () => {
      active = false;
    };
  }, [server.id, range, key]);

  const reload = () => setVersion((v) => v + 1);

  const issue = async () => {
    setBusy(true);
    try {
      const result = await issueAgentCredentials(server.id);
      setDialog(null);
      setInstall(result.install);
      reload();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo generar la credencial' });
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (isEnabled) => {
    try {
      await updateServerMonitoring(server.id, { isEnabled });
      toast.success(isEnabled ? 'Agente activado.' : 'Agente desactivado: NexCore rechazará sus reportes.');
      setDialog(null);
      reload();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo cambiar el agente' });
    }
  };

  const { data, error } = state;
  const monitor = data?.monitor;
  const latest = data?.latest;
  const status = agentStatusOf(monitor);
  const loadingRange = state.key !== key;

  const actions = canManage && data && (
    <span className="infra-cell__badges">
      {!monitor && (
        <Button size="sm" icon={KeyRound} loading={busy} disabled={server.status === 'cancelled'} onClick={issue}>
          Generar credencial del agente
        </Button>
      )}
      {monitor && (
        <>
          <Button variant="ghost" size="sm" icon={SlidersHorizontal} onClick={() => setDialog('thresholds')}>
            Umbrales
          </Button>
          <Button variant="ghost" size="sm" icon={RotateCcw} onClick={() => setDialog('rotate')} disabled={server.status === 'cancelled'}>
            Nueva credencial
          </Button>
          <Button variant="ghost" size="sm" icon={Power} onClick={() => (monitor.isEnabled ? setDialog('disable') : toggle(true))}>
            {monitor.isEnabled ? 'Desactivar' : 'Activar'}
          </Button>
        </>
      )}
    </span>
  );

  return (
    <section id="monitoreo" aria-label="Monitoreo del servidor">
      <Card title="Monitoreo" subtitle={monitor ? undefined : 'Métricas reales que envía el agente instalado en el servidor.'} actions={actions}>
        {error && !data && (
          <Alert tone="danger" title="No se pudo cargar el monitoreo">
            {errorMessage(error)}
          </Alert>
        )}
        {!data && !error && <Skeleton height="120px" radius="10px" />}

        {data && !monitor && (
          <div className="mon-agent__empty">
            <p>
              <Activity size={14} aria-hidden="true" /> Sin datos: este servidor no tiene agente. El agente es un script de bash que envía CPU, memoria, disco, carga y tiempo encendido cada 5 minutos.
              {!canManage && ' Quien administra la infraestructura puede instalarlo.'}
              {server.status === 'cancelled' && ' El servidor está cancelado.'}
            </p>
          </div>
        )}

        {data && monitor && (
          <>
            <div className="mon-range">
              <span className="infra-cell__badges">
                <Badge tone={status.tone} dot pulse={monitor.status === 'silent'}>
                  {status.label}
                </Badge>
                {monitor.lastReportAt && (
                  <span className="infra-cell__meta" title={formatDateTime(monitor.lastReportAt)}>
                    Último reporte {timeAgo(monitor.lastReportAt)}
                  </span>
                )}
              </span>
              {latest && <Segmented label="Rango" options={RANGE_OPTIONS} value={range} onChange={setRange} />}
            </div>

            {monitor.status === 'waiting' && (
              <Alert tone="info" title="Esperando el primer reporte">
                Instala el agente con la configuración que se mostró al generar la credencial. Si no la guardaste, genera una nueva.
              </Alert>
            )}
            {monitor.status === 'silent' && (
              <Alert tone="danger" title="El agente dejó de reportar">
                Puede que el servidor esté apagado, sin red o con el agente detenido. Revisa con <code>sudo -u nexcore-agent /usr/local/bin/nexcore-agent --test</code>.
              </Alert>
            )}
            {monitor.alerting.length > 0 && (
              <Alert tone="danger" title="Sobre el umbral">
                {monitor.alerting.map((m) => METRIC_LABELS[m]).join(', ')} por encima del umbral durante más de 15 minutos.
              </Alert>
            )}

            {latest && (
              <>
                <div className="mon-agent__now">
                  <div className="mon-meters">
                    <UsageMeter label="CPU" value={latest.cpuPct} threshold={monitor.thresholds.cpuAlertPct} />
                    <UsageMeter label="Memoria" value={latest.memoryPct} threshold={monitor.thresholds.memoryAlertPct} />
                    <UsageMeter label="Disco" value={latest.diskPct} threshold={monitor.thresholds.diskAlertPct} />
                  </div>
                  <dl className="mon-agent__facts">
                    <div>
                      <dt>Carga (1 · 5 · 15 min)</dt>
                      <dd className="tabular-nums">{[latest.load1, latest.load5, latest.load15].map((v) => formatNumber(Number(v), { maximumFractionDigits: 2 })).join(' · ')}</dd>
                    </div>
                    <div>
                      <dt>Encendido</dt>
                      <dd>{uptimeText(latest.uptimeSeconds)}</dd>
                    </div>
                    <div>
                      <dt>Memoria total</dt>
                      <dd className="tabular-nums">{`${formatNumber(latest.memoryTotalMb / 1024, { maximumFractionDigits: 1 })} GB`}</dd>
                    </div>
                    <div>
                      <dt>Disco total (/)</dt>
                      <dd className="tabular-nums">{`${formatNumber(Number(latest.diskTotalGb), { maximumFractionDigits: 1 })} GB`}</dd>
                    </div>
                    <div>
                      <dt>Equipo reportado</dt>
                      <dd>{monitor.reportedHostname || '—'}</dd>
                    </div>
                    <div>
                      <dt>Agente</dt>
                      <dd>{`v${monitor.agentVersion}${monitor.lastReportIp ? ` · ${monitor.lastReportIp}` : ''}`}</dd>
                    </div>
                  </dl>
                </div>
                {loadingRange ? (
                  <Skeleton height="200px" radius="10px" />
                ) : (
                  <Suspense fallback={<Skeleton height="200px" radius="10px" />}>
                    <div className="mon-charts">
                      {['cpu', 'memory', 'disk'].map((metric) => (
                        <UsageChart key={metric} metric={metric} points={data.points} granularity={data.granularity} threshold={monitor.thresholds[`${metric}AlertPct`]} timeZone={timeZone} />
                      ))}
                    </div>
                  </Suspense>
                )}
              </>
            )}
            <p className="infra-cell__meta" style={{ marginTop: 'var(--space-4)' }}>
              {`Credencial terminada en ${monitor.secretHint} · generada ${formatDateTime(monitor.secretRotatedAt)} · umbrales: CPU ${monitor.thresholds.cpuAlertPct} %, memoria ${monitor.thresholds.memoryAlertPct} %, disco ${monitor.thresholds.diskAlertPct} %`}
            </p>
          </>
        )}
      </Card>

      {canManage && (
        <>
        <AgentInstallModal install={install} serverName={server.name} onClose={() => setInstall(null)} />

        <ConfirmDialog
          open={dialog === 'rotate'}
          title="¿Generar una credencial nueva?"
          message="La credencial actual deja de funcionar de inmediato: tendrás que poner la nueva configuración en el servidor."
          confirmLabel="Generar credencial"
          tone="danger"
          onConfirm={issue}
          onClose={() => setDialog(null)}
        />
        <ConfirmDialog
          open={dialog === 'disable'}
          title="¿Desactivar el agente?"
          message="NexCore rechazará sus reportes y no avisará si el servidor deja de reportar. Las métricas ya guardadas se conservan."
          confirmLabel="Desactivar"
          tone="danger"
          onConfirm={() => toggle(false)}
          onClose={() => setDialog(null)}
        />
        {monitor && (
          <ThresholdsModal
            open={dialog === 'thresholds'}
            serverId={server.id}
            thresholds={monitor.thresholds}
            onClose={() => setDialog(null)}
            onSaved={() => {
              setDialog(null);
              reload();
            }}
          />
        )}
        </>
      )}
    </section>
  );
}

const THRESHOLD_FIELDS = [
  { name: 'cpuAlertPct', label: 'CPU' },
  { name: 'memoryAlertPct', label: 'Memoria' },
  { name: 'diskAlertPct', label: 'Disco' },
];

/** Umbrales de alerta (50–99 %): avisa si se superan durante 15 minutos. */
function ThresholdsModal({ open, serverId, thresholds, onClose, onSaved }) {
  const toast = useToast();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({ values: Object.fromEntries(THRESHOLD_FIELDS.map((f) => [f.name, String(thresholds[f.name])])) });

  const onSubmit = async (values) => {
    try {
      await updateServerMonitoring(serverId, Object.fromEntries(THRESHOLD_FIELDS.map((f) => [f.name, Number(values[f.name])])));
      toast.success('Umbrales actualizados.');
      onSaved();
    } catch (error) {
      if (applyServerErrors(error, setError, THRESHOLD_FIELDS.map((f) => f.name))) return;
      toast.error(errorMessage(error), { title: 'No se pudieron guardar los umbrales' });
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      size="sm"
      title="Umbrales de alerta"
      description="Se avisa cuando el uso supera el umbral durante 15 minutos seguidos (3 reportes)."
    >
      <form className="infra-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="infra-form__grid">
          {THRESHOLD_FIELDS.map((f) => (
            <Input
              key={f.name}
              label={`${f.label} (%)`}
              type="number"
              inputMode="numeric"
              min={50}
              max={99}
              error={errors[f.name]?.message}
              {...register(f.name, { validate: (v) => (Number.isInteger(Number(v)) && Number(v) >= 50 && Number(v) <= 99) || 'Entre 50 y 99' })}
            />
          ))}
        </div>
        <div className="infra-form__actions">
          <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
            Guardar
          </Button>
        </div>
      </form>
    </Modal>
  );
}
