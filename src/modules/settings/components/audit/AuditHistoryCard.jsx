import { History, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { getAuditHistory } from '../../../../api/audit.api';
import { Button } from '../../../../components/Button/Button';
import { Card } from '../../../../components/Card/Card';
import { Skeleton } from '../../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../../hooks/useAuth';
import { errorMessage } from '../../../../utils/errors';
import { AuditEntry } from './AuditEntry';
import './Audit.css';

/**
 * Quién puede ver el historial de un registro sin audit.read (el mismo mapa
 * que el servidor, audit.controller HISTORY_READ_PERMISSIONS). Los tipos que no
 * están aquí (tareas, documentos…) exigen audit.read.
 */
const HISTORY_READ_PERMISSIONS = {
  client: 'clients.read',
  opportunity: 'clients.read',
  project: 'projects.read_all',
  employee: 'team.read',
  vendor: 'finance.read',
  financial_account: 'finance.read',
  receivable: 'finance.read',
  payable: 'finance.read',
  payment: 'finance.read',
  owner_withdrawal: 'finance.personal',
  coffee_lot: 'coffee.read',
  coffee_investment: 'coffee.read',
  coffee_care_plan: 'coffee.read',
  contract: 'contracts.read',
  recurring_service: 'contracts.read',
  server: 'infrastructure.read',
  domain: 'infrastructure.read',
  infrastructure_service: 'infrastructure.read',
  monitored_site: 'infrastructure.read',
  product: 'products.read',
  product_installation: 'products.read',
  license: 'licenses.read',
};

const SHOWN = 10;

/**
 * Historial de cambios de un registro (Fase 29, tarea 29.2): quién cambió qué y
 * cuándo, con los valores (los protegidos siguen ocultos). Se carga al abrirlo.
 */
export function AuditHistoryCard({ entityType, entityId, title = 'Historial de cambios' }) {
  const { user, can } = useAuth();
  const [state, setState] = useState({ status: 'closed', data: null, error: null });
  const [showAll, setShowAll] = useState(false);
  const permission = HISTORY_READ_PERMISSIONS[entityType];
  if (!entityId || !(can('audit.read') || (permission && can(permission)))) return null;

  const load = () => {
    setState({ status: 'loading', data: null, error: null });
    getAuditHistory(entityType, entityId)
      .then((data) => setState({ status: 'ready', data, error: null }))
      .catch((error) => setState({ status: 'error', data: null, error }));
  };

  const rows = state.data?.rows ?? [];
  const visible = showAll ? rows : rows.slice(0, SHOWN);

  return (
    <Card
      title={title}
      subtitle={state.status === 'ready' ? `${rows.length}${state.data.truncated ? '+' : ''} ${rows.length === 1 ? 'cambio' : 'cambios'}` : 'Quién cambió qué y cuándo'}
      actions={
        state.status === 'ready' ? (
          <Button variant="ghost" size="sm" icon={RefreshCw} onClick={load}>
            Actualizar
          </Button>
        ) : null
      }
    >
      {state.status === 'closed' && (
        <Button variant="secondary" size="sm" icon={History} onClick={load}>
          Ver historial
        </Button>
      )}
      {state.status === 'loading' && (
        <div className="audit-loading" aria-busy="true">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} height="44px" radius="10px" />
          ))}
        </div>
      )}
      {state.status === 'error' && (
        <p className="audit-history__error">
          {errorMessage(state.error)}{' '}
          <Button variant="ghost" size="sm" onClick={load}>
            Reintentar
          </Button>
        </p>
      )}
      {state.status === 'ready' &&
        (rows.length ? (
          <>
            <ul className="audit-log__entries audit-history">
              {visible.map((log, index) => (
                <AuditEntry key={log.id} log={log} index={index} timeZone={user.company.timezone} showDate />
              ))}
            </ul>
            {rows.length > SHOWN && (
              <Button variant="ghost" size="sm" onClick={() => setShowAll((v) => !v)}>
                {showAll ? 'Ver menos' : `Ver los ${rows.length} cambios`}
              </Button>
            )}
            {state.data.truncated && <p className="audit-history__note">Se muestran los 200 más recientes; el resto está en Configuración → Auditoría.</p>}
          </>
        ) : (
          <p className="audit-history__note">Este registro no tiene cambios registrados.</p>
        ))}
    </Card>
  );
}
