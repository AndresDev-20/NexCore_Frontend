import { ChevronLeft, ChevronRight, HandCoins, Plus, Scale, Trash2, Users2, Wallet } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { createWeighing, deleteWeighing, getHarvestWeek, listWeighings, voidPayroll } from '../../../api/coffee.api';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DataTable } from '../../../components/DataTable/DataTable';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { KpiCard } from '../../../components/KpiCard/KpiCard';
import { Segmented } from '../../../components/Segmented/Segmented';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { addDays, mondayOf, todayIn } from '../../../utils/dates';
import { addDecimal } from '../../../utils/decimal';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { parseMoneyInput } from '../../../utils/money-input';
import { VoidReasonModal } from '../../finance/components/VoidReasonModal';
import { PayrollFormModal } from '../components/PayrollFormModal';
import { WeighingEditModal } from '../components/WeighingEditModal';
import { PAYROLL_FUNDING, SLOTS, kilosText, suggestedSlot } from '../coffee-labels';

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const SLOT_OPTIONS = Object.entries(SLOTS).map(([value, { label, icon }]) => ({ value, label, icon }));

/**
 * Cosecha de NexCoffe (Fase 35), pensada para el teléfono en el cafetal:
 * elegir el día, anotar los kilos de cada recolector (al mediodía y en la
 * tarde, todos los pesajes que haga falta) y ver la semana con lo que se le
 * debe a cada uno. Al final de la semana, «Pagar la semana».
 */
export function HarvestPage() {
  const { user: me, can } = useAuth();
  const toast = useToast();
  const { lookups, celebrate } = useOutletContext();
  const canHarvest = can('coffee.harvest');
  const canPay = can('coffee.invest');
  const today = todayIn(me.company?.timezone);
  const [searchParams, setSearchParams] = useSearchParams();
  const weekStart = mondayOf(searchParams.get('week') || today);
  const [day, setDay] = useState(() => (searchParams.get('week') ? weekStart : today));
  const [slot, setSlot] = useState(suggestedSlot());
  const [refresh, setRefresh] = useState(0);
  const [week, setWeek] = useState({ key: null, data: null });
  const [dayRows, setDayRows] = useState({ key: null, rows: [] });
  const [editing, setEditing] = useState(null);
  const [paying, setPaying] = useState(false);
  const [voiding, setVoiding] = useState(null);

  const weekKey = `${weekStart}|${refresh}`;
  const dayKey = `${day}|${refresh}`;
  const reload = useCallback(() => setRefresh((n) => n + 1), []);

  useEffect(() => {
    let active = true;
    getHarvestWeek(weekStart)
      .then((data) => active && setWeek({ key: weekKey, data }))
      .catch((error) => {
        if (!active) return;
        setWeek({ key: weekKey, data: null });
        toast.error(errorMessage(error), { title: 'No se pudo cargar la semana' });
      });
    return () => {
      active = false;
    };
  }, [weekKey, weekStart, toast]);

  useEffect(() => {
    let active = true;
    listWeighings({ date: day })
      .then((data) => active && setDayRows({ key: dayKey, rows: data.rows }))
      .catch(() => active && setDayRows({ key: dayKey, rows: [] }));
    return () => {
      active = false;
    };
  }, [dayKey, day]);

  const goWeek = (offset) => {
    const next = addDays(weekStart, offset * 7);
    setSearchParams(next === mondayOf(today) ? {} : { week: next }, { replace: true });
    setDay(next === mondayOf(today) ? today : next);
  };

  const data = week.data;
  const currency = data?.baseCurrency ?? lookups?.baseCurrency ?? 'COP';
  const loading = week.key !== weekKey;

  // Tarjetas del día: los recolectores activos y quien tenga pesajes ese día.
  const cards = useMemo(() => {
    const map = new Map((lookups?.pickers ?? []).map((p) => [p.id, { picker: p, rows: [] }]));
    for (const w of dayRows.rows) {
      if (!map.has(w.picker.id)) map.set(w.picker.id, { picker: w.picker, rows: [] });
      map.get(w.picker.id).rows.push(w);
    }
    return [...map.values()].sort((a, b) => b.rows.length - a.rows.length || a.picker.name.localeCompare(b.picker.name, 'es'));
  }, [lookups, dayRows.rows]);

  const dayTotal = dayRows.rows.reduce((acc, w) => addDecimal(acc, w.kilos), '0.00');
  const future = day > today;

  const remove = async (weighing) => {
    try {
      await deleteWeighing(weighing.id);
      toast.success(`Se quitó el pesaje de ${kilosText(weighing.kilos)} de ${weighing.picker.name}.`);
      reload();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo quitar el pesaje' });
    }
  };

  const columns = [
    { key: 'picker', header: 'Recolector', mobile: 'title', render: (r) => <span className="finance-cell__main">{r.picker.name}</span> },
    ...(data?.days ?? []).map((d, i) => ({
      key: d,
      header: `${WEEKDAYS[i]} ${Number(d.slice(8))}`,
      align: 'right',
      mobile: 'hide',
      render: (r) => <span className={`tabular-nums${r.days[d] === '0.00' ? ' coffee-muted-value' : ''}`}>{r.days[d] === '0.00' ? '—' : Number(r.days[d]).toLocaleString('es-CO')}</span>,
    })),
    { key: 'kilos', header: 'Kilos', align: 'right', render: (r) => <strong className="tabular-nums">{kilosText(r.kilos)}</strong> },
    { key: 'amount', header: 'Ganó', align: 'right', render: (r) => <span className="tabular-nums">{formatMoney(r.amount, currency)}</span> },
    {
      key: 'unpaid',
      header: 'Se le debe',
      align: 'right',
      render: (r) =>
        r.unpaidAmount === '0.00' ? (
          <Badge tone="success" dot>Pagado</Badge>
        ) : (
          <strong className="tabular-nums coffee-owed">{formatMoney(r.unpaidAmount, currency)}</strong>
        ),
    },
  ];

  return (
    <>
      <div className="coffee-week-nav">
        <Button variant="ghost" iconOnly icon={ChevronLeft} onClick={() => goWeek(-1)} aria-label="Semana anterior" />
        <div className="coffee-week-nav__label">
          <strong>Semana del {formatDateOnly(weekStart)}</strong>
          <span>al {formatDateOnly(addDays(weekStart, 6))}</span>
        </div>
        <Button variant="ghost" iconOnly icon={ChevronRight} onClick={() => goWeek(1)} aria-label="Semana siguiente" disabled={addDays(weekStart, 7) > today} />
        <Link className="coffee-price-chip" to="/coffee/pickers">
          {data?.currentPrice ? `Kilo a ${formatMoney(data.currentPrice, currency)}` : 'Sin precio del kilo'}
        </Link>
      </div>

      <section className="finance-kpis" aria-label="Totales de la semana">
        <div className="finance-kpis__grid finance-kpis__grid--four">
          <KpiCard label="Kilos de la semana" icon={Scale} tone="success" loading={loading} value={data && kilosText(data.totals.kilos)} hint={data ? `${data.totals.pickers} recolector${data.totals.pickers === 1 ? '' : 'es'}` : undefined} />
          <KpiCard label="Valor de la recolección" icon={HandCoins} tone="primary" loading={loading} value={data && formatMoney(data.totals.amount, currency)} hint="Kilos × precio de cada pesaje" />
          <KpiCard label="Por pagar" icon={Wallet} tone={data && data.totals.unpaidAmount !== '0.00' ? 'warning' : 'success'} loading={loading} value={data && formatMoney(data.totals.unpaidAmount, currency)} hint={data ? kilosText(data.totals.unpaidKilos) : undefined} />
          <KpiCard label="Pagado" icon={Users2} tone="neutral" loading={loading} value={data && formatMoney(data.totals.paidAmount, currency)} hint={data ? `${data.payrolls.filter((p) => p.status === 'confirmed').length} pago(s) vigente(s)` : undefined} />
        </div>
      </section>

      <Card
        title="Pesajes del día"
        subtitle={`${formatDateOnly(day)} · ${kilosText(dayTotal)} en total`}
        actions={canHarvest && !future ? <Segmented label="Momento del pesaje" options={SLOT_OPTIONS} value={slot} onChange={setSlot} /> : undefined}
      >
        <div className="coffee-days" role="tablist" aria-label="Día de la semana">
          {(data?.days ?? Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))).map((d, i) => (
            <button
              key={d}
              type="button"
              role="tab"
              aria-selected={d === day}
              disabled={d > today}
              className={`coffee-days__day${d === day ? ' coffee-days__day--active' : ''}${d === today ? ' coffee-days__day--today' : ''}`}
              onClick={() => setDay(d)}
            >
              <span>{WEEKDAYS[i]}</span>
              <strong>{Number(d.slice(8))}</strong>
              <small>{data?.dayTotals[d] && data.dayTotals[d] !== '0.00' ? `${Number(data.dayTotals[d]).toLocaleString('es-CO', { maximumFractionDigits: 0 })} kg` : '·'}</small>
            </button>
          ))}
        </div>

        {cards.length === 0 ? (
          <EmptyState
            icon={Users2}
            title="Todavía no hay recolectores"
            description="Agrega a quienes recogen el café para anotarles los kilos."
            action={canHarvest ? <Link className="coffee-link" to="/coffee/pickers">Agregar recolectores</Link> : undefined}
          />
        ) : (
          <div className="coffee-weigh-grid">
            {cards.map(({ picker, rows }) => (
              <PickerDayCard
                key={picker.id}
                picker={picker}
                rows={rows}
                canHarvest={canHarvest && !future}
                onAdd={async (kilos) => {
                  await createWeighing({ pickerId: picker.id, weighDate: day, slot, kilos });
                  reload();
                }}
                onEdit={setEditing}
                onRemove={remove}
              />
            ))}
          </div>
        )}
      </Card>

      <Card
        flush
        title="La semana"
        subtitle="Kilos por día y lo que se le debe a cada uno"
        actions={
          canPay && data && data.totals.unpaidAmount !== '0.00' ? (
            <Button icon={HandCoins} onClick={() => setPaying(true)}>
              Pagar la semana
            </Button>
          ) : undefined
        }
      >
        <DataTable
          caption="Kilos de la semana por recolector"
          columns={columns}
          rows={loading ? [] : (data?.pickers ?? []).map((r) => ({ ...r, id: r.picker.id }))}
          loading={loading}
          skeletonRows={4}
          empty={{ icon: Scale, title: 'Sin pesajes esta semana', description: 'Los kilos que anotes cada día se suman aquí.' }}
        />
      </Card>

      {data && data.payrolls.length > 0 && (
        <Card title="Pagos de esta semana">
          <ul className="coffee-payrolls">
            {data.payrolls.map((p) => (
              <li key={p.id} className={`coffee-payroll${p.status === 'void' ? ' coffee-payroll--void' : ''}`}>
                <div className="coffee-payroll__head">
                  <span className="finance-code">{p.code}</span>
                  <strong className="tabular-nums">{formatMoney(p.amount, currency)}</strong>
                  {p.status === 'void' ? <Badge tone="neutral">Anulado</Badge> : <Badge tone={PAYROLL_FUNDING[p.fundingSource]?.tone}>{p.account?.name ?? PAYROLL_FUNDING[p.fundingSource]?.short}</Badge>}
                  {canPay && p.status === 'confirmed' && (
                    <Button variant="ghost" size="sm" onClick={() => setVoiding(p)}>
                      Anular
                    </Button>
                  )}
                </div>
                <p className="coffee-muted">
                  Pagado el {formatDateOnly(p.payDate)} · {kilosText(p.kilos)} · {p.pickers} recolector{p.pickers === 1 ? '' : 'es'}
                  {p.fundingNote ? ` · ${p.fundingNote}` : ''}
                </p>
                <ul className="coffee-payroll__lines">
                  {p.breakdown.map((line) => (
                    <li key={line.pickerId}>
                      <span>{line.name}</span>
                      <span className="tabular-nums">{kilosText(line.kilos)}</span>
                      <span className="tabular-nums">{formatMoney(line.amount, currency)}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <WeighingEditModal weighing={editing} lookups={lookups} today={today} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />
      <PayrollFormModal
        open={paying}
        week={data}
        lookups={lookups}
        today={today}
        onClose={() => setPaying(false)}
        onSaved={() => {
          setPaying(false);
          celebrate();
          reload();
        }}
      />
      <VoidReasonModal
        open={Boolean(voiding)}
        title={`¿Anular el pago ${voiding?.code ?? ''}?`}
        consequence={
          voiding?.account
            ? 'No se borra: queda anulado, la plata vuelve a la cuenta con la fecha de hoy y los pesajes quedan otra vez por pagar.'
            : 'No se borra: queda anulado y los pesajes quedan otra vez por pagar.'
        }
        confirmLabel="Anular pago"
        onConfirm={async (reason) => {
          await voidPayroll(voiding.id, reason);
          toast.success(`${voiding.code} quedó anulado: los pesajes vuelven a estar por pagar.`);
          setVoiding(null);
          reload();
        }}
        onClose={() => setVoiding(null)}
      />
    </>
  );
}

/** Un recolector en el día: sus pesajes y un campo para anotar el siguiente. */
function PickerDayCard({ picker, rows, canHarvest, onAdd, onEdit, onRemove }) {
  const toast = useToast();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const total = rows.reduce((acc, w) => addDecimal(acc, w.kilos), '0.00');

  const submit = async (event) => {
    event.preventDefault();
    const kilos = parseMoneyInput(value);
    if (!kilos || Number(kilos) <= 0) {
      toast.error('Escribe los kilos, por ejemplo 25 o 12,5');
      return;
    }
    setBusy(true);
    try {
      await onAdd(kilos);
      setValue('');
    } catch (error) {
      toast.error(errorMessage(error), { title: `No se pudo anotar a ${picker.name}` });
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="coffee-weigh">
      <header className="coffee-weigh__head">
        <span className="coffee-weigh__name">{picker.name}</span>
        <strong className="coffee-weigh__total tabular-nums">{kilosText(total)}</strong>
      </header>
      {rows.length > 0 && (
        <ul className="coffee-weigh__list">
          {rows.map((w) => {
            const SlotIcon = SLOTS[w.slot]?.icon;
            return (
              <li key={w.id} className={`coffee-weigh__chip${w.paid ? ' coffee-weigh__chip--paid' : ''}`}>
                <button type="button" disabled={!canHarvest || w.paid} onClick={() => onEdit(w)} title={w.paid ? `Pagado en ${w.payroll?.code}` : 'Corregir'}>
                  {SlotIcon && <SlotIcon aria-hidden="true" />}
                  <span className="tabular-nums">{kilosText(w.kilos)}</span>
                </button>
                {canHarvest && !w.paid && (
                  <button type="button" className="coffee-weigh__remove" aria-label={`Quitar ${kilosText(w.kilos)} de ${picker.name}`} onClick={() => onRemove(w)}>
                    <Trash2 aria-hidden="true" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {canHarvest && (
        <form className="coffee-weigh__form" onSubmit={submit}>
          <input
            className="coffee-weigh__input"
            inputMode="decimal"
            placeholder="Kilos"
            aria-label={`Kilos de ${picker.name}`}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            disabled={busy}
          />
          <Button type="submit" size="sm" icon={Plus} loading={busy} aria-label={`Anotar kilos de ${picker.name}`}>
            Anotar
          </Button>
        </form>
      )}
    </article>
  );
}
