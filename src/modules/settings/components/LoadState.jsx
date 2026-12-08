import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { errorMessage } from '../../../utils/errors';

/** Mientras cargan los datos: tarjetas con skeleton. */
export function LoadingCards({ count = 2 }) {
  return (
    <div className="settings-form__skeleton" aria-busy="true" aria-label="Cargando">
      {Array.from({ length: count }, (_, index) => (
        <Card key={index}>
          <div className="settings-form__skeleton">
            <Skeleton width="30%" height="16px" />
            <Skeleton width="100%" height="42px" radius="10px" />
            <Skeleton width="100%" height="42px" radius="10px" />
          </div>
        </Card>
      ))}
    </div>
  );
}

/** Si la carga falla: mensaje y botón para reintentar. */
export function LoadError({ error, onRetry }) {
  return (
    <Card>
      <EmptyState
        icon={AlertTriangle}
        title="No pudimos cargar la información"
        description={errorMessage(error)}
        action={
          <Button variant="secondary" icon={RotateCcw} onClick={onRetry}>
            Reintentar
          </Button>
        }
      />
    </Card>
  );
}
