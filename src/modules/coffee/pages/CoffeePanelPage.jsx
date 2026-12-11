import { CalendarClock, Coins, HandCoins, Plus, RefreshCw, Scale, Sprout, Store, Trees, TrendingDown, TrendingUp, Wallet, Warehouse } from 'lucide-react';
import { Suspense, lazy, useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { getCoffeePanel } from '../../../api/coffee.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { KpiCard } from '../../../components/KpiCard/KpiCard';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { CoffeeBreakdown } from '../components/CoffeeBreakdown';
import { CoffeePlant } from '../components/CoffeePlant';
import { InvestmentFormModal } from '../components/InvestmentFormModal';
import { LotCard } from '../components/LotCard';
import { LotFormModal } from '../components/LotFormModal';
import { arrobasText, kilosText, ACTIVITY_TYPES, DUE_STATUSES, FUNDING_SOURCES, STAGES, ageText, dueText, harvestText, intervalText, quantityText } from '../coffee-labels';

const InvestmentMonths = lazy(() => import('../components/CoffeeCharts').then((m) => ({ default: m.InvestmentMonths })));

/**
 * Panel de NexCoffe (Fase 34): cuánto lleva invertido el café, en qué, de
 * dónde salió la plata, cómo van los lotes y qué labor toca.
 */
export function CoffeePanelPage() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const { lookups, reloadLookups, celebrate } = useOutletContext();
  const canManage = can('coffee.manage');
  const canInvest = can('coffee.invest');

  const [refreshKey, setRefreshKey] = useState(0);
  const [state, setState] = useState({ key: -1, data: null, error: null });
  const [lotOpen, setLotOpen] = useState(false);
  const [investState, setInvestState] = useState(null);

  useEffect(() => {
    let active = true;
    getCoffeePanel()
      .then((data) => active && setState({ key: refreshKey, data, error: null }))
      .catch((error) => active && setState({ key: refreshKey, data: null, error: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const refresh = () => setRefreshKey((k) => k + 1);
  const loading = state.key !== refreshKey;
  const panel = loading ? null : state.data;
  const currency = panel?.baseCurrency ?? lookups?.baseCurrency ?? 'COP';
  const money = (value) => formatMoney(value, currency);

  if (!loading && state.error) {
    return (
      <Alert tone="danger" title="No se pudo cargar el panel del café">
        {state.error}{' '}
        <Button variant="ghost" size="sm" icon={RefreshCw} onClick={refresh}>
          Reintentar
        </Button>
      </Alert>
    );
  }

  const noLots = panel && panel.lots.length === 0;
  const hero = panel?.nextHarvest;
  const actions = (
    <div className="coffee-actions">
      {canManage && (
        <Button variant={noLots ? 'primary' : 'ghost'} icon={Sprout} onClick={() => setLotOpen(true)}>
          Registrar lote
        </Button>
      )}
      {canInvest && !noLots && (
        <Button icon={Plus} onClick={() => setInvestState({})} disabled={!lookups}>
          Registrar gasto o inversión
        </Button>
      )}
    </div>
  );

  return (
    <>
      {actions}

      {loading ? (
        <Skeleton height="220px" />
      ) : noLots ? (
        <Card>
          <EmptyState
            icon={Sprout}
            title="Empieza registrando tu primer lote"
            description="Cuántos árboles hay, qué semilla y cuándo se sembró. Después anotas cada abono, limpia o fumigación y aquí ves cuánto lleva invertido el café."
            action={canManage ? <Button icon={Sprout} onClick={() => setLotOpen(true)}>Registrar lote</Button> : undefined}
          />
        </Card>
      ) : (
        <section className="coffee-hero">
          <div className="coffee-hero__plant">
            <CoffeePlant progress={hero?.age.progress ?? 0} stage={hero?.age.stage ?? 'growing'} size={200} />
          </div>
          <div className="coffee-hero__text">
            <p className="coffee-hero__eyebrow">{hero ? `${hero.name} · ${hero.trees.toLocaleString('es-CO')} árboles de ${hero.variety}` : 'Tu cultivo'}</p>
            <p className="coffee-hero__age">{hero ? ageText(hero.age) : '—'}</p>
            <p className="coffee-hero__stage">
              {hero && <Badge tone={STAGES[hero.age.stage].tone} dot pulse={hero.age.stage !== 'producing'}>{STAGES[hero.age.stage].label}</Badge>}
              <span>{hero ? harvestText(hero.age) : ''}</span>
            </p>
            {hero && (
              <>
                <div className="coffee-progress coffee-progress--large" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={hero.age.progress} aria-label="Camino a la primera cosecha">
                  <span style={{ '--value': `${hero.age.progress}%` }} />
                </div>
                <p className="coffee-hero__milestones">
                  <span>Siembra · {formatDateOnly(hero.plantedOn)}</span>
                  <span>{hero.age.progress} %</span>
                  <span>Primera cosecha · {formatDateOnly(hero.age.firstHarvestDate)}</span>
                </p>
              </>
            )}
          </div>
        </section>
      )}

      {!noLots && (
        <section className="finance-kpis" aria-label="Lo invertido en el café">
          <div className="finance-kpis__grid finance-kpis__grid--four">
            <KpiCard label="Invertido en total" icon={Coins} tone="success" loading={loading} value={panel && money(panel.totals.invested)}
              hint={panel ? `${panel.totals.count} inversión${panel.totals.count === 1 ? '' : 'es'} vigente${panel.totals.count === 1 ? '' : 's'}` : undefined} />
            <KpiCard label="Puso Nexoon" icon={Wallet} tone="primary" loading={loading} value={panel && money(panel.totals.fromNexoon)}
              hint="Desde cuentas de NexCore y lo de antes de NexCore" />
            <KpiCard label="Costo por árbol" icon={Trees} tone="warning" loading={loading} value={panel && money(panel.totals.perTree)}
              hint={panel ? `${panel.totals.trees.toLocaleString('es-CO')} árboles en ${panel.totals.lots} lote${panel.totals.lots === 1 ? '' : 's'}` : undefined} />
            <KpiCard label="Labores pendientes" icon={CalendarClock} tone={panel?.nextLabors.some((l) => l.dueStatus === 'overdue') ? 'danger' : 'neutral'} loading={loading}
              value={panel && String(panel.nextLabors.filter((l) => l.dueStatus !== 'ok').length)}
              hint={panel ? `${panel.nextLabors.filter((l) => l.dueStatus === 'overdue').length} vencida(s) · ${panel.nextLabors.filter((l) => l.dueStatus === 'soon').length} pronto` : undefined} />
          </div>
        </section>
      )}

      {!noLots && panel && <HarvestResults harvest={panel.harvest} money={money} />}

      {panel && !noLots && (
        <>
          <Card title="Inversión mes a mes" subtitle={`En ${currency}. Barras: lo de cada mes · línea: el acumulado`}>
            {Number(panel.totals.invested) > 0 ? (
              <Suspense fallback={<Skeleton height="260px" />}>
                <InvestmentMonths months={panel.months} currency={currency} />
              </Suspense>
            ) : (
              <EmptyState icon={Coins} title="Todavía no hay inversiones" description="Registra el primer abono, limpia o fumigación para ver la gráfica." />
            )}
          </Card>

          <div className="coffee-grid">
            <Card title="¿En qué se ha ido?" subtitle="Por labor, sin las anuladas">
              {panel.byActivity.length ? (
                <CoffeeBreakdown
                  currency={currency}
                  total={panel.totals.invested}
                  onSelect={(type) => navigate(`/coffee/investments?activityType=${type}`)}
                  items={panel.byActivity.map((r) => ({ key: r.activityType, label: ACTIVITY_TYPES[r.activityType].label, icon: ACTIVITY_TYPES[r.activityType].icon, color: ACTIVITY_TYPES[r.activityType].color, amount: r.amountBase, detail: `${r.count} registro${r.count === 1 ? '' : 's'}` }))}
                />
              ) : (
                <p className="coffee-muted">Aún no hay inversiones.</p>
              )}
            </Card>
            <Card title="¿De dónde salió la plata?" subtitle="Nexoon, préstamos o dinero propio">
              {panel.byFunding.length ? (
                <CoffeeBreakdown
                  currency={currency}
                  total={panel.totals.invested}
                  onSelect={(source) => navigate(`/coffee/investments?fundingSource=${source}`)}
                  items={panel.byFunding.map((r) => ({ key: r.fundingSource, label: FUNDING_SOURCES[r.fundingSource].label, icon: FUNDING_SOURCES[r.fundingSource].icon, color: r.fundingSource === 'account' || r.fundingSource === 'historic' ? 'var(--nx-blue-500)' : r.fundingSource === 'loan' ? 'var(--coffee-amber)' : 'var(--coffee-leaf)', amount: r.amountBase, detail: `${r.count} registro${r.count === 1 ? '' : 's'}` }))}
                />
              ) : (
                <p className="coffee-muted">Aún no hay inversiones.</p>
              )}
            </Card>
          </div>

          <div className="coffee-grid">
            <Card title="Próximas labores" subtitle="Según el plan y la última vez que se hizo" actions={<Link className="coffee-link" to="/coffee/care">Ver el plan</Link>}>
              {panel.nextLabors.length ? (
                <ul className="coffee-labors">
                  {panel.nextLabors.map((labor, index) => {
                    const activity = ACTIVITY_TYPES[labor.activityType];
                    return (
                      <li key={labor.id} className={`coffee-labor coffee-labor--${labor.dueStatus}`} style={{ '--i': index }}>
                        <span className="coffee-activity-icon" style={{ '--tone': activity.color }} aria-hidden="true">
                          <activity.icon />
                        </span>
                        <span className="coffee-labor__text">
                          <strong>{activity.label} · {labor.lot?.name ?? 'Toda la finca'}</strong>
                          <small>{intervalText(labor.intervalValue, labor.intervalUnit)} · {labor.lastDone ? `última ${formatDateOnly(labor.lastDone)}` : 'sin registros aún'}</small>
                        </span>
                        <span className="coffee-labor__due">
                          <Badge tone={DUE_STATUSES[labor.dueStatus].tone} dot>{dueText(labor.daysLeft)}</Badge>
                          <small className="tabular-nums">{formatDateOnly(labor.nextDue)}</small>
                        </span>
                        {canInvest && labor.dueStatus !== 'ok' && (
                          <Button size="sm" variant="ghost" onClick={() => setInvestState({ activityType: labor.activityType, lotId: labor.lot?.id })}>
                            Ya la hice
                          </Button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <EmptyState icon={CalendarClock} title="Sin plan de labores" description="Anota cada cuánto toca abonar, limpiar o fumigar y aquí verás qué viene." action={canManage ? <Button size="sm" variant="ghost" onClick={() => navigate('/coffee/care')}>Armar el plan</Button> : undefined} />
              )}
            </Card>
            <Card title="Últimas inversiones" actions={<Link className="coffee-link" to="/coffee/investments">Ver todas</Link>}>
              {panel.recentInvestments.length ? (
                <ul className="coffee-recent">
                  {panel.recentInvestments.map((inv, index) => {
                    const activity = ACTIVITY_TYPES[inv.activityType];
                    return (
                      <li key={inv.id} style={{ '--i': index }}>
                        <span className="coffee-activity-icon" style={{ '--tone': activity.color }} aria-hidden="true">
                          <activity.icon />
                        </span>
                        <span className="coffee-recent__text">
                          <strong>{inv.description}</strong>
                          <small>{formatDateOnly(inv.investmentDate)} · {inv.lot?.name ?? 'Toda la finca'}{quantityText(inv) ? ` · ${quantityText(inv)}` : ''}</small>
                        </span>
                        <span className={`coffee-recent__amount tabular-nums${inv.status === 'void' ? ' coffee-recent__amount--void' : ''}`}>{formatMoney(inv.amount, inv.currencyCode)}</span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="coffee-muted">Aún no hay inversiones.</p>
              )}
            </Card>
          </div>

          <Card title="Lotes" subtitle="Lo invertido incluye su parte de lo de toda la finca (según sus árboles)" actions={<Link className="coffee-link" to="/coffee/lots">Ver lotes</Link>}>
            <div className="coffee-lots">
              {panel.lots.filter((l) => l.status !== 'retired').map((lot, index) => (
                <LotCard key={lot.id} lot={lot} currency={currency} index={index} onOpen={(l) => navigate(`/coffee/lots/${l.id}`)} />
              ))}
            </div>
          </Card>
        </>
      )}

      <LotFormModal
        open={lotOpen}
        lot={null}
        onClose={() => setLotOpen(false)}
        onSaved={() => {
          setLotOpen(false);
          celebrate();
          reloadLookups();
          refresh();
        }}
      />
      <InvestmentFormModal
        state={investState}
        lookups={lookups}
        onClose={() => setInvestState(null)}
        onSaved={() => {
          setInvestState(null);
          celebrate();
          refresh();
        }}
      />
    </>
  );
}

/**
 * Cosecha y ganancia (Fase 35): ventas − (gastos e inversiones + recolección),
 * desde el inicio y por año; lo recogido, lo que se debe a los recolectores y
 * lo que hay en bodega.
 */
function HarvestResults({ harvest, money }) {
  const { totals, stock, byYear } = harvest;
  const losing = totals.profit.startsWith('-');
  return (
    <Card title="Cosecha y ganancia" subtitle="Ventas menos todo lo que ha costado el café: gastos, inversiones y recolección">
      <div className="finance-kpis__grid finance-kpis__grid--four">
        <KpiCard label="Ventas" icon={Store} tone="success" value={money(totals.sales)} hint={`${kilosText(totals.kilosSold)} vendidos`} />
        <KpiCard label="Costos" icon={Coins} tone="warning" value={money(totals.costs)} hint={`${money(totals.investments)} gastos e inversiones + ${money(totals.picking)} recolección`} />
        <KpiCard label={losing ? 'Falta por recuperar' : 'Ganancia'} icon={losing ? TrendingDown : TrendingUp} tone={losing ? 'danger' : 'success'} value={money(totals.profit)} hint="Desde el inicio del cultivo" />
        <KpiCard label="Costo por arroba" icon={Scale} tone="neutral" value={totals.costPerArroba ? money(totals.costPerArroba) : '—'} hint={totals.costPerDryKilo ? `${money(totals.costPerDryKilo)} por kilo seco` : 'Aparece cuando entre café seco a la bodega'} />
      </div>
      <dl className="coffee-harvest-facts">
        <div>
          <dt><Scale aria-hidden="true" /> Recogido</dt>
          <dd className="tabular-nums">{kilosText(totals.kilosPicked)}</dd>
        </div>
        <div>
          <dt><HandCoins aria-hidden="true" /> Por pagar a recolectores</dt>
          <dd className="tabular-nums">{money(totals.owedToPickers)}</dd>
        </div>
        <div>
          <dt><Warehouse aria-hidden="true" /> En bodega</dt>
          <dd className="tabular-nums">{arrobasText(stock.arrobas)} · {kilosText(stock.kilos)}</dd>
        </div>
      </dl>
      {byYear.length > 1 && (
        <table className="coffee-years">
          <caption className="sr-only">Ganancia por año</caption>
          <thead>
            <tr>
              <th scope="col">Año</th>
              <th scope="col">Ventas</th>
              <th scope="col">Costos</th>
              <th scope="col">Ganancia</th>
            </tr>
          </thead>
          <tbody>
            {byYear.map((y) => (
              <tr key={y.year}>
                <th scope="row">{y.year}</th>
                <td className="tabular-nums">{money(y.sales)}</td>
                <td className="tabular-nums">{money(y.costs)}</td>
                <td className={`tabular-nums${y.profit.startsWith('-') ? ' coffee-owed' : ''}`}>{money(y.profit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}
