import { RefreshCw } from 'lucide-react';
import { Suspense, lazy, useEffect, useState } from 'react';
import { getDashboardTrends } from '../../../api/dashboard.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Segmented } from '../../../components/Segmented/Segmented';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { errorMessage } from '../../../utils/errors';

/** Recharts en un fragmento aparte: solo se descarga si hay gráficas que mostrar. */
const charts = () => import('./DashboardCharts');
const IncomeExpenseChart = lazy(() => charts().then((m) => ({ default: m.IncomeExpenseChart })));
const ProfitCashChart = lazy(() => charts().then((m) => ({ default: m.ProfitCashChart })));
const RecurringRevenueChart = lazy(() => charts().then((m) => ({ default: m.RecurringRevenueChart })));
const ExpensesByCategoryChart = lazy(() => charts().then((m) => ({ default: m.ExpensesByCategoryChart })));
const ProjectProfitabilityChart = lazy(() => charts().then((m) => ({ default: m.ProjectProfitabilityChart })));
const ProjectStatusChart = lazy(() => charts().then((m) => ({ default: m.ProjectStatusChart })));

const MONTH_OPTIONS = [
  { value: 6, label: '6 meses' },
  { value: 12, label: '12 meses' },
  { value: 24, label: '24 meses' },
];

function ChartSlot({ children }) {
  return (
    <Card>
      <Suspense fallback={<Skeleton width="100%" height="280px" radius="10px" />}>{children}</Suspense>
    </Card>
  );
}

/**
 * Gráficas: las financieras solo si el usuario tiene dashboard.financial
 * (`withFinance`, porque llegó la sección `finance`); el estado de los
 * proyectos con projects.read. refreshKey: el «Actualizar» de la página.
 */
export function TrendsSection({ withFinance, projects, refreshKey }) {
  const [months, setMonths] = useState(12);
  const [retry, setRetry] = useState(0);
  // Cada combinación de meses, «Actualizar» y «Reintentar» es una petición; carga
  // mientras la última respondida no sea la pedida.
  const requestKey = `${months}-${refreshKey}-${retry}`;
  const [state, setState] = useState({ data: null, error: null, key: null });

  useEffect(() => {
    if (!withFinance) return undefined;
    let active = true;
    getDashboardTrends({ months })
      .then((data) => active && setState({ data, error: null, key: requestKey }))
      .catch((error) => active && setState((prev) => ({ ...prev, error, key: requestKey })));
    return () => {
      active = false;
    };
  }, [withFinance, months, requestKey]);

  if (!withFinance && !projects) return null;
  const { data, error } = state;
  const loading = withFinance && state.key !== requestKey;
  const currency = data?.baseCurrency;

  return (
    <section className="dash-section" aria-labelledby="dash-trends-title">
      <div className="dash-section__header">
        <h2 id="dash-trends-title" className="dash-section__title">
          Tendencias
        </h2>
        {withFinance && (
          <div className="dash-trends__months">
            <Segmented label="Meses de las gráficas" options={MONTH_OPTIONS} value={months} onChange={setMonths} />
          </div>
        )}
      </div>

      {error && (
        <Alert tone="danger" title="No se pudieron cargar las gráficas">
          {errorMessage(error)}{' '}
          <Button variant="ghost" size="sm" icon={RefreshCw} onClick={() => setRetry((n) => n + 1)}>
            Reintentar
          </Button>
        </Alert>
      )}

      <div className={`dash-charts${loading && data ? ' dash-content--refreshing' : ''}`}>
        {withFinance && !data && loading && (
          <>
            {[0, 1].map((key) => (
              <Card key={key}>
                <Skeleton width="100%" height="280px" radius="10px" />
              </Card>
            ))}
          </>
        )}
        {data?.cashflow && (
          <>
            <ChartSlot>
              <IncomeExpenseChart months={data.cashflow} currency={currency} />
            </ChartSlot>
            <ChartSlot>
              <ProfitCashChart months={data.cashflow} currency={currency} />
            </ChartSlot>
            <ChartSlot>
              <RecurringRevenueChart rows={data.recurringRevenue} currency={currency} />
            </ChartSlot>
            <ChartSlot>
              <ExpensesByCategoryChart expenses={data.expensesByCategory} currency={currency} months={data.months} />
            </ChartSlot>
          </>
        )}
        {data?.projectProfitability && (
          <ChartSlot>
            <ProjectProfitabilityChart profitability={data.projectProfitability} currency={currency} />
          </ChartSlot>
        )}
        {projects && (
          <ChartSlot>
            <ProjectStatusChart projects={projects} />
          </ChartSlot>
        )}
      </div>
    </section>
  );
}
