import { CirclePause, CirclePlay, FlagOff, Pencil, Plus, Repeat } from 'lucide-react';
import { useEffect, useState } from 'react';
import { listContractServices } from '../../../api/contracts.api';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { SERVICE_CYCLES, SERVICE_STATUSES } from '../contract-labels';
import { ServiceFormModal } from './ServiceFormModal';
import { ServiceStatusModal } from './ServiceStatusModal';

/**
 * Servicios recurrentes del contrato: importe por período, equivalente
 * mensual, próximo cobro con su período y acciones (contracts.update).
 * Un contrato terminado o cancelado ya no recibe servicios ni cambios.
 * onChanged(): para refrescar la ficha (cobros, MRR).
 */
export function ContractServicesCard({ contract, lookups, today, refreshKey, onChanged }) {
  const { can } = useAuth();
  const key = `${contract.id}|${refreshKey}`;
  const [state, setState] = useState({ key: null, rows: [], error: false });
  const [formState, setFormState] = useState(null);
  const [action, setAction] = useState(null); // { kind, service }

  useEffect(() => {
    let active = true;
    listContractServices(contract.id, { includeEnded: true, limit: 100 })
      // Los terminados al final; el resto por próxima fecha de cobro (como llegan).
      .then(({ rows }) => active && setState({ key, rows: [...rows].sort((a, b) => (a.status === 'ended') - (b.status === 'ended')), error: false }))
      .catch(() => active && setState({ key, rows: [], error: true }));
    return () => {
      active = false;
    };
  }, [contract.id, key]);

  const loading = state.key !== key;
  const closed = ['ended', 'cancelled'].includes(contract.status);
  const canManage = can('contracts.update') && !closed;
  const saved = () => {
    setFormState(null);
    setAction(null);
    onChanged();
  };

  return (
    <Card
      title="Servicios recurrentes"
      subtitle={closed ? 'El contrato está cerrado: sus servicios quedaron terminados.' : contract.status === 'active' ? 'Se cobran en cada período mientras estén activos.' : 'Se cobrarán cuando el contrato esté activo.'}
      actions={
        canManage && (
          <Button size="sm" icon={Plus} onClick={() => setFormState({ mode: 'create' })} disabled={!lookups}>
            Agregar servicio
          </Button>
        )
      }
    >
      {loading ? (
        <Skeleton height="120px" />
      ) : state.error ? (
        <p className="ctr-empty">No se pudieron cargar los servicios.</p>
      ) : state.rows.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title="Sin servicios recurrentes"
          description={canManage ? 'Agrega lo que se cobra periódicamente: mantenimiento mensual, hosting anual, soporte…' : undefined}
        />
      ) : (
        <ul className="ctr-services">
          {state.rows.map((service) => {
            const status = SERVICE_STATUSES[service.status];
            const cycle = SERVICE_CYCLES[service.billingCycle];
            return (
              <li key={service.id} className={`ctr-services__item${service.status === 'ended' ? ' ctr-services__item--ended' : ''}`}>
                <div className="ctr-services__main">
                  <span className="ctr-services__name">
                    {service.name}
                    <Badge tone={status.tone} dot>
                      {status.label}
                    </Badge>
                  </span>
                  <span className="ctr-cell__meta">
                    {[cycle.label, service.category?.name, `desde ${formatDateOnly(service.startDate)}`, service.endDate && `hasta ${formatDateOnly(service.endDate)}`]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  {service.description && <span className="ctr-cell__meta">{service.description}</span>}
                </div>
                <div className="ctr-services__amount">
                  <span className="ctr-services__total">
                    {formatMoney(service.total, service.currencyCode)} {cycle.short}
                  </span>
                  <span className="ctr-cell__meta">
                    {cycle.months > 1 ? `≈ ${formatMoney(service.monthlyAmount, service.currencyCode)} al mes sin IVA` : `Sin IVA ${formatMoney(service.subtotal, service.currencyCode)}`}
                  </span>
                </div>
                <div className="ctr-services__next">
                  <span>
                    {service.status === 'ended'
                      ? `Terminado el ${formatDateOnly(service.endedOn)}`
                      : service.status === 'paused'
                        ? `Pausado desde el ${formatDateOnly(service.pausedOn)}: no se cobra`
                        : service.nextPeriod
                          ? `Próximo cobro: ${formatDateOnly(service.nextPeriod.start)} (período hasta ${formatDateOnly(service.nextPeriod.end)})`
                          : 'Sin más períodos por cobrar'}
                    {service.nextPeriodIndex > 0 && (
                      <span className="ctr-cell__meta"> · {service.nextPeriodIndex === 1 ? '1 período cobrado' : `${service.nextPeriodIndex} períodos cobrados u omitidos`}</span>
                    )}
                  </span>
                  {canManage && (
                    <span className="ctr-services__actions">
                      <Button variant="ghost" size="sm" icon={Pencil} iconOnly title="Editar" aria-label={`Editar ${service.name}`} onClick={() => setFormState({ mode: 'edit', service })} disabled={!lookups} />
                      {service.status === 'active' && (
                        <Button variant="ghost" size="sm" icon={CirclePause} iconOnly title="Pausar" aria-label={`Pausar ${service.name}`} onClick={() => setAction({ kind: 'pause', service })} />
                      )}
                      {service.status === 'paused' && (
                        <Button variant="ghost" size="sm" icon={CirclePlay} iconOnly title="Reanudar" aria-label={`Reanudar ${service.name}`} onClick={() => setAction({ kind: 'resume', service })} />
                      )}
                      {service.status !== 'ended' && (
                        <Button variant="ghost" size="sm" icon={FlagOff} iconOnly title="Terminar" aria-label={`Terminar ${service.name}`} onClick={() => setAction({ kind: 'end', service })} />
                      )}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ServiceFormModal state={formState} contract={contract} lookups={lookups} onClose={() => setFormState(null)} onSaved={saved} />
      <ServiceStatusModal action={action} today={today} onClose={() => setAction(null)} onSaved={saved} />
    </Card>
  );
}
