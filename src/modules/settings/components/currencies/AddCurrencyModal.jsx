import { Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { getCurrencyCatalog, setCurrencyActive } from '../../../../api/currencies.api';
import { EmptyState } from '../../../../components/EmptyState/EmptyState';
import { Input } from '../../../../components/Form/Input';
import { Modal } from '../../../../components/Modal/Modal';
import { Skeleton } from '../../../../components/Skeleton/Skeleton';
import { useToast } from '../../../../hooks/useToast';
import { errorMessage } from '../../../../utils/errors';

/** Quita tildes para buscar "dolar" y encontrar "Dólar". */
const normalize = (text) =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Catálogo ISO con buscador para agregar una moneda a la empresa. */
export function AddCurrencyModal({ open, onClose, existingCodes, onAdded }) {
  const toast = useToast();
  const [catalog, setCatalog] = useState(null);
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(null);

  // El catálogo se pide la primera vez que se abre el modal.
  useEffect(() => {
    if (!open || catalog) return;
    getCurrencyCatalog()
      .then(setCatalog)
      .catch((error) => toast.error(errorMessage(error), { title: 'No se pudo cargar el catálogo' }));
  }, [open, catalog, toast]);

  const results = useMemo(() => {
    if (!catalog) return [];
    const term = normalize(query.trim());
    return catalog
      .filter((c) => !existingCodes.includes(c.code))
      .filter((c) => !term || normalize(c.code).includes(term) || normalize(c.name).includes(term))
      .slice(0, 40);
  }, [catalog, query, existingCodes]);

  const add = async (currency) => {
    setAdding(currency.code);
    try {
      await setCurrencyActive(currency.code, true);
      toast.success(`${currency.name} (${currency.code}) se agregó a la empresa.`);
      setQuery('');
      onAdded();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo agregar la moneda' });
    } finally {
      setAdding(null);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Agregar moneda"
      description="Catálogo oficial ISO 4217. La moneda queda activa al agregarla."
      size="md"
    >
      <div className="currency-picker">
        <Input
          icon={Search}
          placeholder="Buscar por código o nombre (USD, euro, peso…)"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Buscar moneda"
        />

        {!catalog ? (
          <div className="currency-picker__loading">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} height="44px" radius="10px" />
            ))}
          </div>
        ) : results.length === 0 ? (
          <EmptyState title="Sin resultados" description="Prueba con el código de 3 letras (p. ej. MXN)." />
        ) : (
          <ul className="currency-picker__list">
            {results.map((currency) => (
              <li key={currency.code}>
                <button
                  type="button"
                  className="currency-picker__option"
                  onClick={() => add(currency)}
                  disabled={adding !== null}
                >
                  <span className="currency-list__code">{currency.code}</span>
                  <span className="currency-picker__name">{currency.name}</span>
                  <span className="currency-picker__symbol">{currency.symbol}</span>
                  <Plus className="currency-picker__add" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
