import { CreditCard, Pencil, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { listPaymentMethods, updatePaymentMethod } from '../../../../api/catalogs.api';
import { Badge } from '../../../../components/Badge/Badge';
import { Button } from '../../../../components/Button/Button';
import { Card } from '../../../../components/Card/Card';
import { EmptyState } from '../../../../components/EmptyState/EmptyState';
import { Skeleton } from '../../../../components/Skeleton/Skeleton';
import { Switch } from '../../../../components/Switch/Switch';
import { useToast } from '../../../../hooks/useToast';
import { errorMessage } from '../../../../utils/errors';
import { PAYMENT_METHOD_TYPES } from './payment-method-types';
import { PaymentMethodFormModal } from './PaymentMethodFormModal';
import './Catalogs.css';

/** Métodos de pago (incluidos los inactivos, que se ven atenuados). */
export function PaymentMethodList({ canManage }) {
  const toast = useToast();
  const [methods, setMethods] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [busyId, setBusyId] = useState(null);
  const [modal, setModal] = useState(null);

  useEffect(() => {
    let active = true;
    listPaymentMethods({ includeInactive: true })
      .then((data) => {
        if (active) setMethods(data);
      })
      .catch((error) => {
        if (active) toast.error(errorMessage(error), { title: 'No se pudieron cargar los métodos de pago' });
      });
    return () => {
      active = false;
    };
  }, [refreshKey, toast]);

  const refresh = () => setRefreshKey((key) => key + 1);

  const setActive = async (method, isActive) => {
    setBusyId(method.id);
    try {
      await updatePaymentMethod(method.id, { isActive });
      toast.success(`"${method.name}" quedó ${isActive ? 'activo' : 'inactivo'}.`);
      refresh();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo cambiar el estado' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card
      title="Métodos de pago"
      subtitle="Cómo se cobra o se paga. Las cuentas bancarias y la caja se configuran en Finanzas."
      flush
      actions={
        canManage && (
          <Button variant="secondary" size="sm" icon={Plus} onClick={() => setModal({ mode: 'create' })}>
            Nuevo método
          </Button>
        )
      }
    >
      {!methods ? (
        <div className="category-tree__loading">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} height="52px" radius="10px" />
          ))}
        </div>
      ) : methods.length === 0 ? (
        <EmptyState icon={CreditCard} title="No hay métodos de pago" />
      ) : (
        <ul className="payment-methods">
          {methods.map((method, index) => {
            const { label, icon: Icon } = PAYMENT_METHOD_TYPES[method.type] ?? PAYMENT_METHOD_TYPES.other;
            return (
              <li
                key={method.id}
                className={`payment-methods__item${method.isActive ? '' : ' payment-methods__item--inactive'}`}
                style={{ '--i': index }}
              >
                <span className="payment-methods__icon" aria-hidden="true">
                  <Icon />
                </span>
                <span className="payment-methods__info">
                  <span className="payment-methods__name">{method.name}</span>
                  {/* El tipo solo se muestra si aporta algo (no repite el nombre). */}
                  {label !== method.name && <span className="payment-methods__type">{label}</span>}
                </span>
                {method.isSystem && <Badge>Base</Badge>}
                {!method.isActive && <Badge tone="warning">Inactivo</Badge>}
                {canManage && (
                  <span className="category-tree__actions">
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={Pencil}
                      iconOnly
                      title="Editar"
                      aria-label={`Editar ${method.name}`}
                      onClick={() => setModal({ mode: 'edit', method })}
                    />
                    <Switch
                      checked={method.isActive}
                      busy={busyId === method.id}
                      label={`${method.isActive ? 'Desactivar' : 'Activar'} ${method.name}`}
                      onChange={(next) => setActive(method, next)}
                    />
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <PaymentMethodFormModal
        state={modal}
        onClose={() => setModal(null)}
        onSaved={() => {
          setModal(null);
          refresh();
        }}
      />
    </Card>
  );
}
