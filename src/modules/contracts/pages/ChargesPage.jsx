import { CheckCircle2, Coins, Info, Receipt, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { generateRecurringCharges, previewRecurringCharges } from '../../../api/contracts.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { DataTable } from '../../../components/DataTable/DataTable';
import { KpiCard } from '../../../components/KpiCard/KpiCard';
import { Segmented } from '../../../components/Segmented/Segmented';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { addDays, todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';

/** Último día del mes de `date` (AAAA-MM-DD). */
function endOfMonth(date) {
  const [y, m] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

const HORIZONS = [
  { value: 'today', label: 'Hasta hoy' },
  { value: 'month', label: 'Hasta fin de mes' },
  { value: 'advance', label: 'Próximos 31 días' },
];

const untilFor = (horizon, today) => (horizon === 'month' ? endOfMonth(today) : horizon === 'advance' ? addDays(today, 31) : today);

/**
 * Cobros recurrentes: vista previa de los períodos por cobrar hasta una fecha y,
 * con finance.create, su generación como cuentas por cobrar en BORRADOR (que
 * Finanzas revisa y emite). Repetir la generación no duplica nada.
 */
export function ChargesPage() {
  const { user: me, can } = useAuth();
  const toast = useToast();
  const canGenerate = can('finance.create');
  const today = todayIn(me.company?.timezone);

  const [horizon, setHorizon] = useState('today');
  const until = untilFor(horizon, today);
  const [refreshKey, setRefreshKey] = useState(0);
  const requestKey = `${until}|${refreshKey}`;
  const [state, setState] = useState({ key: null, data: null, error: null });
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    let active = true;
    previewRecurringCharges({ until })
      .then((data) => active && setState({ key: requestKey, data, error: null }))
      .catch((error) => active && setState({ key: requestKey, data: null, error: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [until, requestKey]);

  const loading = state.key !== requestKey;
  const { data } = state;
  const charges = (data?.charges ?? []).map((c) => ({ ...c, key: `${c.service.id}-${c.periodStart}` }));

  const generate = async () => {
    try {
      const generated = await generateRecurringCharges({ until });
      setResult(generated);
      setConfirming(false);
      toast.success(generated.generated === 1 ? 'Se generó 1 cobro en borrador.' : `Se generaron ${generated.generated} cobros en borrador.`);
      setRefreshKey((k) => k + 1);
    } catch (error) {
      setConfirming(false);
      toast.error(errorMessage(error), { title: 'No se pudieron generar los cobros' });
    }
  };

  const columns = [
    {
      key: 'contract',
      header: 'Contrato',
      render: (c) => (
        <span className="ctr-cell">
          <Link to={`/contracts/${c.service.contract.id}`} className="ctr-cell__main ctr-list__name">
            {c.service.contract.code}
          </Link>
          <span className="ctr-cell__meta">{c.service.client?.name}</span>
        </span>
      ),
    },
    { key: 'service', header: 'Servicio', render: (c) => c.service.name },
    {
      key: 'period',
      header: 'Período',
      render: (c) => (
        <span className="tabular-nums">
          {formatDateOnly(c.periodStart)} – {formatDateOnly(c.periodEnd)}
        </span>
      ),
    },
    { key: 'total', header: 'Total', align: 'right', render: (c) => <span className="tabular-nums">{formatMoney(c.total, c.currencyCode)}</span> },
  ];

  return (
    <>
      <div className="ctr-toolbar">
        <div className="ctr-toolbar__views">
          <Segmented
            label="Hasta qué fecha cobrar"
            options={HORIZONS}
            value={horizon}
            onChange={(value) => {
              setResult(null);
              setHorizon(value);
            }}
          />
        </div>
        <span className="ctr-toolbar__range">Períodos que empiezan hasta el {formatDateOnly(until)}</span>
      </div>

      {state.error && (
        <Alert tone="danger" title="No se pudo cargar la vista previa">
          {state.error}
        </Alert>
      )}

      <div className="ctr-kpis">
        <KpiCard label="Cobros por generar" value={data ? String(charges.length) : '—'} icon={Receipt} loading={loading} hint="Uno por servicio y período" />
        {data?.totalsByCurrency.length ? (
          data.totalsByCurrency.map((t) => (
            <KpiCard key={t.currencyCode} label={`Total en ${t.currencyCode}`} value={formatMoney(t.total, t.currencyCode)} icon={Coins} tone="success" loading={loading} hint="Con IVA, como se facturará" />
          ))
        ) : (
          <KpiCard label="Total por facturar" value={data ? 'Nada pendiente' : '—'} icon={Coins} tone="neutral" loading={loading} />
        )}
      </div>

      <Card>
        <div className="ctr-generate">
          <div className="ctr-generate__text">
            <span className="ctr-generate__title">
              <Sparkles aria-hidden="true" width={16} height={16} /> Generar cobros pendientes
            </span>
            <span className="ctr-cell__meta">
              Crea una cuenta por cobrar en borrador por cada período. Finanzas las revisa y las emite; nunca se registra un pago. Repetirlo no duplica cobros.
            </span>
          </div>
          {canGenerate ? (
            <Button icon={Sparkles} onClick={() => setConfirming(true)} disabled={loading || charges.length === 0}>
              {charges.length ? `Generar ${charges.length === 1 ? '1 cobro' : `${charges.length} cobros`}` : 'Nada por generar'}
            </Button>
          ) : (
            <span className="ctr-cell__meta">Generar exige el permiso de Finanzas para registrar cuentas.</span>
          )}
        </div>
      </Card>

      {result && (
        <Card title="Resultado de la generación" subtitle={`Hasta el ${formatDateOnly(result.until)}`}>
          {result.receivables.length ? (
            <ul className="ctr-list">
              {result.receivables.map((r) => (
                <li key={r.id} className="ctr-list__item">
                  <span className="ctr-list__icon ctr-list__icon--primary" aria-hidden="true">
                    <CheckCircle2 />
                  </span>
                  <span className="ctr-list__main">
                    {can('finance.read') ? (
                      <Link to={`/finance/receivables/${r.id}`} className="ctr-list__name">
                        {r.service.contract.code} · {r.service.name}
                      </Link>
                    ) : (
                      <span className="ctr-list__name">
                        {r.service.contract.code} · {r.service.name}
                      </span>
                    )}
                    <span className="ctr-cell__meta">
                      {formatDateOnly(r.periodStart)} – {formatDateOnly(r.periodEnd)} · borrador por emitir
                    </span>
                  </span>
                  <span className="ctr-list__side tabular-nums">{formatMoney(r.total, r.currencyCode)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ctr-empty">No había cobros nuevos por generar.</p>
          )}
          {can('finance.read') && result.receivables.length > 0 && (
            <p className="ctr-note">
              <Info aria-hidden="true" />
              <Link to="/finance/receivables">Ir a Finanzas › Por cobrar para revisarlos y emitirlos</Link>
            </p>
          )}
        </Card>
      )}

      {data?.skipped.length > 0 && (
        <Alert tone="warning" title="Servicios que no se pueden cobrar ahora">
          {data.skipped.map((s) => `${s.service.contract.code} · ${s.service.name}: ${s.reason}`).join(' — ')}
        </Alert>
      )}

      <Card title="Vista previa" subtitle="Lo que se generaría con la fecha elegida. Todavía no se ha creado nada." flush>
        <DataTable
          caption="Cobros por generar"
          rowKey="key"
          columns={columns}
          rows={charges}
          loading={loading}
          skeletonRows={3}
          empty={{ icon: Receipt, title: 'No hay cobros pendientes', description: 'Los servicios activos de contratos activos ya están cobrados hasta esta fecha.' }}
        />
      </Card>

      <ConfirmDialog
        open={confirming}
        title="¿Generar los cobros?"
        message={`Se crearán ${charges.length === 1 ? '1 cuenta por cobrar' : `${charges.length} cuentas por cobrar`} en borrador (${(data?.totalsByCurrency ?? [])
          .map((t) => formatMoney(t.total, t.currencyCode))
          .join(' y ')}). Después, Finanzas las revisa y las emite.`}
        confirmLabel="Generar"
        onConfirm={generate}
        onClose={() => setConfirming(false)}
      />
    </>
  );
}
