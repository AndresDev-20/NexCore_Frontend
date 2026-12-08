import { AlertTriangle, CalendarRange, FileSignature, Repeat } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getRecurringRevenue } from '../../../api/contracts.api';
import { KpiCard } from '../../../components/KpiCard/KpiCard';
import { formatDateOnly, formatMoney } from '../../../utils/format';

/**
 * MRR y ARR de hoy (sin IVA) en moneda base, con el detalle por moneda al pie.
 * Una moneda sin tasa registrada no se suma y se avisa (no se inventa una tasa).
 */
export function RecurringRevenueKpis({ activeContracts }) {
  const [state, setState] = useState({ data: null, loading: true });

  useEffect(() => {
    let active = true;
    getRecurringRevenue()
      .then((data) => active && setState({ data, loading: false }))
      .catch(() => active && setState({ data: null, loading: false }));
    return () => {
      active = false;
    };
  }, []);

  const { data, loading } = state;
  const base = data?.baseCurrency ?? 'COP';
  const foreign = (data?.byCurrency ?? []).filter((c) => c.currencyCode !== base);
  const rateHint = foreign
    .filter((c) => c.rate)
    .map((c) => `${formatMoney(c.mrr, c.currencyCode)} a la tasa del ${formatDateOnly(c.rateDate)}`)
    .join(' · ');
  const services = (data?.byCurrency ?? []).reduce((n, c) => n + c.services, 0);

  return (
    <div className="ctr-kpis">
      <KpiCard
        label="MRR (ingreso recurrente mensual)"
        value={data ? formatMoney(data.total.mrr, base) : '—'}
        icon={Repeat}
        tone="success"
        loading={loading}
        hint={rateHint ? `Incluye ${rateHint}` : 'Servicios activos de contratos activos, sin IVA'}
      />
      <KpiCard label="ARR (al año)" value={data ? formatMoney(data.total.arr, base) : '—'} icon={CalendarRange} tone="primary" loading={loading} hint="MRR × 12" />
      <KpiCard
        label="Contratos activos"
        value={activeContracts === null ? '—' : String(activeContracts)}
        icon={FileSignature}
        tone="neutral"
        loading={loading || activeContracts === null}
        hint={data ? `${services === 1 ? '1 servicio recurrente' : `${services} servicios recurrentes`} cobrándose` : undefined}
      />
      {data?.missingRates.length > 0 && (
        <KpiCard
          label="Sin tasa de cambio"
          value={data.missingRates.join(', ')}
          icon={AlertTriangle}
          tone="warning"
          hint="No se suman al total: registra su tasa en Configuración › Monedas"
        />
      )}
    </div>
  );
}
