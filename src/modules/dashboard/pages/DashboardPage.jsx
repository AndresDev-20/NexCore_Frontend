import { LayoutDashboard, RefreshCw } from 'lucide-react';
import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { getDashboard } from '../../../api/dashboard.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { useAuth } from '../../../hooks/useAuth';
import { errorMessage } from '../../../utils/errors';
import { MissingRatesAlert, MonthFinanceKpis, PositionKpis, RecurringKpis } from '../components/FinanceKpis';
import { OperationsKpis, OperationsKpisLoading } from '../components/OperationsKpis';
import { TrendsSection } from '../components/TrendsSection';
import { AlertsStrip } from '../components/AlertsStrip';
import { DashboardPanels } from '../components/Panels';
import { greeting, longDate } from '../dashboard-labels';
import '../Dashboard.css';

/**
 * Solo con `npm run dev`: en la versión de producción la condición es falsa,
 * así que la tarjeta y sus datos no se incluyen en el paquete.
 */
const DevProgressCard = import.meta.env.DEV
  ? lazy(() => import('../../system/components/DevProgressCard').then((m) => ({ default: m.DevProgressCard })))
  : null;

const timeFormat = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit' });

/**
 * Dashboard (Fase 26). Dibuja solo las secciones que envía el servidor según
 * los permisos del usuario. «Actualizar» vuelve a pedir los datos sin quitar
 * los que ya se ven.
 */
export function DashboardPage() {
  const { user } = useAuth();
  const [state, setState] = useState({ data: null, error: null, loading: true, loadedAt: null });
  const [requestKey, setRequestKey] = useState(0);

  useEffect(() => {
    let active = true;
    getDashboard()
      .then((data) => active && setState({ data, error: null, loading: false, loadedAt: new Date() }))
      .catch((error) => active && setState((prev) => ({ ...prev, error, loading: false })));
    return () => {
      active = false;
    };
  }, [requestKey]);

  const refresh = useCallback(() => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    setRequestKey((key) => key + 1);
  }, []);

  const { data, error, loading, loadedAt } = state;
  const firstName = user?.fullName?.split(' ')[0];
  const hasOperations = data && Object.keys(data.operations).length > 0;
  const hasIndicators = hasOperations || Boolean(data?.finance || data?.recurring);

  return (
    <div className="dash-page">
      <header className="dash-header">
        <div className="dash-header__text">
          <p className="dash-header__greeting">
            {greeting()}
            {firstName ? `, ${firstName}` : ''}
          </p>
          <p className="dash-header__date">{data ? longDate(data.today) : ' '}</p>
        </div>
        <div className="dash-header__actions">
          {loadedAt && <span className="dash-header__updated">Actualizado a las {timeFormat.format(loadedAt)}</span>}
          <Button variant="secondary" size="sm" icon={RefreshCw} loading={loading && Boolean(data)} disabled={loading} onClick={refresh}>
            Actualizar
          </Button>
        </div>
      </header>

      {error && (
        <Alert tone="danger" title="No se pudo cargar el tablero">
          {errorMessage(error)}{' '}
          <Button variant="ghost" size="sm" icon={RefreshCw} onClick={refresh}>
            Reintentar
          </Button>
        </Alert>
      )}

      {!data && loading && <OperationsKpisLoading />}

      {data && (
        <div className={`dash-content${loading ? ' dash-content--refreshing' : ''}`}>
          <AlertsStrip alerts={data.alerts} currency={data.finance?.baseCurrency} />
          <MissingRatesAlert finance={data.finance} recurring={data.recurring} />
          {!hasIndicators && (
            <Card>
              <EmptyState
                icon={LayoutDashboard}
                title="Tu rol no tiene indicadores en el tablero"
                description="Los indicadores aparecen según los módulos que puedes consultar. Si necesitas ver alguno, pídele acceso a un administrador."
              />
            </Card>
          )}
          {data.finance && <MonthFinanceKpis finance={data.finance} />}
          {hasOperations && <OperationsKpis operations={data.operations} />}
          <DashboardPanels panels={data.panels} currency={data.finance?.baseCurrency} />
          {data.finance && <PositionKpis finance={data.finance} />}
          {data.recurring && <RecurringKpis recurring={data.recurring} />}
          <TrendsSection withFinance={Boolean(data.finance)} projects={data.operations.projects} refreshKey={requestKey} />
        </div>
      )}

      {DevProgressCard && (
        <Suspense fallback={null}>
          <DevProgressCard />
        </Suspense>
      )}
    </div>
  );
}
