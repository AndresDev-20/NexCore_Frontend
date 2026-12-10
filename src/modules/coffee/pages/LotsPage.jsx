import { Search, Sprout } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { listLots } from '../../../api/coffee.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Input } from '../../../components/Form/Input';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { Switch } from '../../../components/Switch/Switch';
import { useAuth } from '../../../hooks/useAuth';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { errorMessage } from '../../../utils/errors';
import { LotCard } from '../components/LotCard';
import { LotFormModal } from '../components/LotFormModal';

/** Lotes de NexCoffe (Fase 34): cada uno con su mata, su edad y lo invertido. */
export function LotsPage() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const { lookups, reloadLookups, celebrate } = useOutletContext();
  const canManage = can('coffee.manage');

  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search.trim());
  const [includeRetired, setIncludeRetired] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [state, setState] = useState({ key: null, rows: [], error: null });
  const [formOpen, setFormOpen] = useState(false);

  const key = `${debounced}|${includeRetired}|${refreshKey}`;
  useEffect(() => {
    let active = true;
    listLots({ ...(debounced ? { search: debounced } : {}), ...(includeRetired ? { includeRetired: true } : {}) })
      .then((rows) => active && setState({ key, rows, error: null }))
      .catch((error) => active && setState({ key, rows: [], error: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [key, debounced, includeRetired]);

  const loading = state.key !== key;
  const currency = lookups?.baseCurrency ?? 'COP';

  return (
    <>
      <div className="coffee-toolbar">
        <Input icon={Search} placeholder="Buscar por nombre, variedad o vereda" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Buscar lotes" />
        <label className="coffee-toolbar__switch">
          <Switch checked={includeRetired} onChange={setIncludeRetired} label="Ver también los retirados" />
          <span>Ver retirados</span>
        </label>
        {canManage && (
          <Button icon={Sprout} onClick={() => setFormOpen(true)}>
            Registrar lote
          </Button>
        )}
      </div>

      {state.error && !loading ? (
        <Alert tone="danger" title="No se pudieron cargar los lotes">
          {state.error}
        </Alert>
      ) : loading ? (
        <div className="coffee-lots">
          <Skeleton height="180px" />
          <Skeleton height="180px" />
        </div>
      ) : state.rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={Sprout}
            title={debounced ? 'No hay lotes con esa búsqueda' : 'Todavía no hay lotes'}
            description={debounced ? undefined : 'Registra cada lote con sus árboles, la semilla y la fecha de siembra.'}
            action={!debounced && canManage ? <Button icon={Sprout} onClick={() => setFormOpen(true)}>Registrar lote</Button> : undefined}
          />
        </Card>
      ) : (
        <div className="coffee-lots">
          {state.rows.map((lot, index) => (
            <LotCard key={lot.id} lot={lot} currency={currency} index={index} onOpen={(l) => navigate(`/coffee/lots/${l.id}`)} />
          ))}
        </div>
      )}

      <LotFormModal
        open={formOpen}
        lot={null}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          celebrate();
          reloadLookups();
          setRefreshKey((k) => k + 1);
        }}
      />
    </>
  );
}
