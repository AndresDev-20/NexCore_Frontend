import { Badge } from '../../../components/Badge/Badge';
import { formatMoney } from '../../../utils/format';
import { LOT_STATUSES, STAGES, ageText, harvestText } from '../coffee-labels';
import { CoffeePlant } from './CoffeePlant';

/** Tarjeta de un lote (Fase 34): la mata según su edad, el avance a cosecha y lo invertido. */
export function LotCard({ lot, currency, onOpen, index = 0 }) {
  const stage = STAGES[lot.age.stage];
  const retired = lot.status !== 'active';
  return (
    <button type="button" className="coffee-lot" style={{ '--i': index }} onClick={() => onOpen(lot)} aria-label={`Abrir ${lot.name}`}>
      <span className="coffee-lot__plant">
        <CoffeePlant progress={lot.age.progress} stage={lot.age.stage} size={104} />
      </span>
      <span className="coffee-lot__body">
        <span className="coffee-lot__top">
          <span className="coffee-lot__name">{lot.name}</span>
          {retired ? <Badge tone={LOT_STATUSES[lot.status].tone}>{LOT_STATUSES[lot.status].label}</Badge> : <Badge tone={stage.tone} dot>{stage.label}</Badge>}
        </span>
        <span className="coffee-lot__meta">
          {lot.code} · {lot.trees.toLocaleString('es-CO')} árboles · {lot.variety}
        </span>
        <span className="coffee-lot__age">{ageText(lot.age)} sembrado</span>
        <span className="coffee-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={lot.age.progress} aria-label="Camino a la primera cosecha">
          <span style={{ '--value': `${lot.age.progress}%` }} />
        </span>
        <span className="coffee-lot__harvest">{harvestText(lot.age)}</span>
        <span className="coffee-lot__money">
          <strong className="tabular-nums">{formatMoney(lot.invested.total, currency)}</strong>
          <small className="tabular-nums">{formatMoney(lot.invested.perTree, currency)} por árbol</small>
        </span>
      </span>
    </button>
  );
}
