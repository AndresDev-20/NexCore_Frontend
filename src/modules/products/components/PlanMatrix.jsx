import { Check, Minus } from 'lucide-react';
import { limitText } from '../product-labels';

/**
 * Tabla de planes de un manifiesto: una columna por plan; filas con las
 * funcionalidades (incluida o no) y los límites («Ilimitado» = null).
 * plans: [{ code, name, allFeatures, features: [{ key }], limits: [{ key, value }] }]
 * features / limits: las del manifiesto (con nombre y unidad).
 */
export function PlanMatrix({ plans, features, limits }) {
  if (!plans?.length) return null;
  const included = new Map(plans.map((plan) => [plan.code, new Set(plan.features.map((f) => f.key))]));

  return (
    <div className="prd-matrix" role="region" aria-label="Planes" tabIndex={0}>
      <table className="prd-matrix__table">
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Funcionalidad o límite</span>
            </th>
            {plans.map((plan) => (
              <th key={plan.code} scope="col">
                {plan.name}
                {plan.allFeatures && <span className="prd-matrix__all">Todas</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="prd-matrix__group">
            <th scope="rowgroup" colSpan={plans.length + 1}>
              Funcionalidades
            </th>
          </tr>
          {features.map((feature) => (
            <tr key={feature.key}>
              <th scope="row">
                <span className="prd-matrix__name">{feature.name}</span>
                <span className="prd-code">{feature.key}</span>
              </th>
              {plans.map((plan) => (
                <td key={plan.code}>
                  {included.get(plan.code).has(feature.key) ? (
                    <Check className="prd-matrix__yes" aria-label="Incluida" />
                  ) : (
                    <Minus className="prd-matrix__no" aria-label="No incluida" />
                  )}
                </td>
              ))}
            </tr>
          ))}
          {limits.length > 0 && (
            <tr className="prd-matrix__group">
              <th scope="rowgroup" colSpan={plans.length + 1}>
                Límites
              </th>
            </tr>
          )}
          {limits.map((limit) => (
            <tr key={limit.key}>
              <th scope="row">
                <span className="prd-matrix__name">{limit.name}</span>
                <span className="prd-code">{limit.key}</span>
              </th>
              {plans.map((plan) => {
                const value = plan.limits.find((l) => l.key === limit.key)?.value ?? null;
                return (
                  <td key={plan.code} className={value === null ? 'prd-matrix__unlimited' : 'tabular-nums'}>
                    {limitText(value, limit.unit)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
