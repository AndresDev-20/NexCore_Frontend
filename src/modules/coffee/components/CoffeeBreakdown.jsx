import { formatMoney, formatPercent } from '../../../utils/format';

/**
 * Lista con barras de participación (por labor, por origen del dinero), Fase 34.
 * items: [{ key, label, icon?, color?, amount (texto), count?, detail? }] · total: texto.
 * La proporción se calcula con Number solo para el ancho de la barra.
 */
export function CoffeeBreakdown({ items, total, currency, onSelect }) {
  const sum = Number(total) || 0;
  return (
    <ul className="coffee-breakdown">
      {items.map((item, index) => {
        const share = sum > 0 ? Number(item.amount) / sum : 0;
        const Icon = item.icon;
        const content = (
          <>
            {Icon && (
              <span className="coffee-breakdown__icon" style={{ '--tone': item.color }} aria-hidden="true">
                <Icon />
              </span>
            )}
            <span className="coffee-breakdown__name">
              {item.label}
              {item.detail && <small>{item.detail}</small>}
            </span>
            <span className="coffee-breakdown__value tabular-nums">
              {formatMoney(item.amount, currency)} <small>{formatPercent(share * 100, 0)}</small>
            </span>
            <span className="coffee-breakdown__bar" aria-hidden="true">
              <span style={{ '--share': `${Math.max(share * 100, 1.5)}%`, '--tone': item.color, '--i': index }} />
            </span>
          </>
        );
        return (
          <li key={item.key} className="coffee-breakdown__item" style={{ '--i': index }}>
            {onSelect ? (
              <button type="button" className="coffee-breakdown__row" onClick={() => onSelect(item.key)} aria-label={`Ver ${item.label}`}>
                {content}
              </button>
            ) : (
              <div className="coffee-breakdown__row">{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
