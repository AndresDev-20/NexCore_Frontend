import { Badge } from '../../../components/Badge/Badge';
import { LICENSE_STATUSES } from '../product-labels';

/**
 * Estado que ve el producto hoy (`effectiveStatus`). Si difiere del guardado
 * (prueba o gracia vencidas que el proceso aún no cambia), se explica debajo.
 */
export function LicenseStatusBadge({ license }) {
  const effective = LICENSE_STATUSES[license.effectiveStatus];
  return (
    <span className="prd-cell">
      <Badge tone={effective.tone} dot>
        {effective.label}
      </Badge>
      {license.effectiveStatus !== license.status && (
        <span className="prd-cell__meta">{license.status === 'trial' ? 'La prueba terminó' : 'La gracia terminó'}: el proceso la suspenderá</span>
      )}
    </span>
  );
}
