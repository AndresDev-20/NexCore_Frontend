import { Plus } from 'lucide-react';
import { useState } from 'react';
import { setCurrencyActive } from '../../../../api/currencies.api';
import { Badge } from '../../../../components/Badge/Badge';
import { Button } from '../../../../components/Button/Button';
import { Card } from '../../../../components/Card/Card';
import { Switch } from '../../../../components/Switch/Switch';
import { useToast } from '../../../../hooks/useToast';
import { errorMessage } from '../../../../utils/errors';
import { AddCurrencyModal } from './AddCurrencyModal';
import './Currencies.css';

/** Monedas de la empresa con interruptor para activarlas o desactivarlas. */
export function CurrencyList({ currencies, canManage, onChanged }) {
  const toast = useToast();
  const [busyCode, setBusyCode] = useState(null);
  const [adding, setAdding] = useState(false);

  const toggle = async (currency, isActive) => {
    setBusyCode(currency.code);
    try {
      await setCurrencyActive(currency.code, isActive);
      toast.success(`${currency.name} quedó ${isActive ? 'activa' : 'inactiva'}.`);
      onChanged();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo cambiar la moneda' });
    } finally {
      setBusyCode(null);
    }
  };

  return (
    <Card
      title="Monedas de la empresa"
      subtitle="Las monedas activas se pueden usar en cobros, pagos y tasas de cambio."
      flush
      actions={
        canManage && (
          <Button variant="secondary" size="sm" icon={Plus} onClick={() => setAdding(true)}>
            Agregar moneda
          </Button>
        )
      }
    >
      <ul className="currency-list">
        {currencies.map((currency, index) => (
          <li
            key={currency.code}
            className={`currency-list__item${currency.isActive ? '' : ' currency-list__item--inactive'}`}
            style={{ '--i': index }}
          >
            <span className="currency-list__code">{currency.code}</span>
            <span className="currency-list__info">
              <span className="currency-list__name">{currency.name}</span>
              <span className="currency-list__meta">
                Símbolo {currency.symbol} · {currency.decimals} decimales
              </span>
            </span>
            {currency.isBase && <Badge tone="primary">Moneda base</Badge>}
            {!currency.isActive && <Badge>Inactiva</Badge>}
            <Switch
              checked={currency.isActive}
              busy={busyCode === currency.code}
              disabled={!canManage || currency.isBase}
              label={`${currency.isActive ? 'Desactivar' : 'Activar'} ${currency.name}`}
              title={currency.isBase ? 'La moneda base no se puede desactivar' : undefined}
              onChange={(next) => toggle(currency, next)}
            />
          </li>
        ))}
      </ul>

      <AddCurrencyModal
        open={adding}
        onClose={() => setAdding(false)}
        existingCodes={currencies.map((c) => c.code)}
        onAdded={() => {
          setAdding(false);
          onChanged();
        }}
      />
    </Card>
  );
}
