import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getEffectiveRate } from '../../../../api/currencies.api';
import { Badge } from '../../../../components/Badge/Badge';
import { Button } from '../../../../components/Button/Button';
import { Card } from '../../../../components/Card/Card';
import { Skeleton } from '../../../../components/Skeleton/Skeleton';
import { formatDateOnly, formatRate } from '../../../../utils/format';

/** Una tasa con más de estos días se marca como desactualizada. */
const STALE_AFTER_DAYS = 3;

/**
 * Tasa vigente hoy de cada moneda activa (excepto la base).
 * `refreshKey` cambia cuando se registra o corrige una tasa.
 */
export function EffectiveRates({ currencies, baseCurrency, refreshKey, canManage, onRegister }) {
  const [rates, setRates] = useState(null);
  const codes = currencies.map((c) => c.code).join(',');

  useEffect(() => {
    let active = true;
    const list = codes ? codes.split(',') : [];
    Promise.allSettled(list.map((code) => getEffectiveRate(code))).then((results) => {
      if (!active) return;
      setRates(
        list.map((code, index) =>
          results[index].status === 'fulfilled'
            ? { code, ...results[index].value }
            : { code, missing: true }
        )
      );
    });
    return () => {
      active = false;
    };
  }, [codes, refreshKey]);

  return (
    <Card
      title="Tasas vigentes hoy"
      subtitle={`Cuántos ${baseCurrency} vale 1 unidad de cada moneda. Se usan al registrar movimientos.`}
    >
      {currencies.length === 0 ? (
        <p>Activa otra moneda además de {baseCurrency} para registrar tasas de cambio.</p>
      ) : !rates ? (
        <div className="rate-tiles">
          {currencies.map((c) => (
            <Skeleton key={c.code} height="112px" radius="14px" />
          ))}
        </div>
      ) : (
        <div className="rate-tiles">
          {rates.map((rate, index) => {
            const stale = !rate.missing && rate.ageDays > STALE_AFTER_DAYS;
            const modifier = rate.missing ? ' rate-tile--missing' : stale ? ' rate-tile--stale' : '';
            return (
              <article key={rate.code} className={`rate-tile${modifier}`} style={{ '--i': index }}>
                <span className="rate-tile__pair">
                  1 {rate.code} → {baseCurrency}
                </span>
                <span className="rate-tile__value">
                  {rate.missing ? '—' : formatRate(rate.rate)}
                  {!rate.missing && <small>{baseCurrency}</small>}
                </span>
                <div className="rate-tile__footer">
                  {rate.missing ? (
                    <Badge tone="danger" dot>Sin tasa registrada</Badge>
                  ) : stale ? (
                    <Badge tone="warning" dot>Desactualizada · hace {rate.ageDays} días</Badge>
                  ) : (
                    <span>Vigente desde {formatDateOnly(rate.effectiveDate)}</span>
                  )}
                  {canManage && (rate.missing || stale) && (
                    <Button variant="ghost" size="sm" icon={Plus} onClick={() => onRegister(rate.code)}>
                      Registrar
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </Card>
  );
}
