import { ArrowRight, ChevronDown, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useId, useState } from 'react';
import { SECURITY_EVENTS, auditChanges, describeAction, entityInfo } from './audit-labels';
import './Audit.css';

function Value({ children }) {
  return children === null || children === undefined ? (
    <span className="audit-entry__empty">vacío</span>
  ) : (
    <span className="audit-entry__value">{children}</span>
  );
}

/** Una acción del registro: quién, qué, cuándo y, al desplegar, qué cambió. */
export function AuditEntry({ log, index = 0, timeZone = 'America/Bogota', showDate = false }) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const { icon: EntityIcon, label: entityLabel } = entityInfo(log.entityType);
  const security = SECURITY_EVENTS[log.action];
  // Los eventos de seguridad no tienen «cambios» que desplegar (solo, p. ej., el número de intento).
  const changes = security ? [] : auditChanges(log);
  const isCreation = !log.oldValues;
  const Icon = security ? (security.alert ? ShieldAlert : ShieldCheck) : EntityIcon;
  const tone = security ? (security.alert ? ' audit-entry--alert' : ' audit-entry--security') : '';

  return (
    <li className={`audit-entry${open ? ' audit-entry--open' : ''}${tone}`} style={{ '--i': index }}>
      <span className="audit-entry__icon" aria-hidden="true">
        <Icon />
      </span>

      <div className="audit-entry__body">
        <div className="audit-entry__summary">
          <p className="audit-entry__text">
            {/* Sin usuario: una acción automática (p. ej. el estado de una licencia); un usuario borrado conserva su nombre. */}
            <strong>{log.user?.fullName ?? 'El sistema'}</strong> {describeAction(log)}
          </p>
          <span className="audit-entry__meta">
            <time dateTime={log.createdAt}>
              {new Intl.DateTimeFormat('es-CO', {
                ...(showDate ? { day: 'numeric', month: 'short', year: 'numeric' } : {}),
                hour: 'numeric',
                minute: '2-digit',
                timeZone,
              }).format(new Date(log.createdAt))}
            </time>
            <span aria-hidden="true">·</span>
            {security ? <span className="audit-entry__tag">Seguridad</span> : entityLabel}
            {security && log.newValues?.attempt && (
              <>
                <span aria-hidden="true">·</span>
                {`intento ${log.newValues.attempt}`}
              </>
            )}
            {log.ip && (
              <>
                <span aria-hidden="true">·</span>
                <span title="Dirección IP">IP {log.ip}</span>
              </>
            )}
          </span>
        </div>

        {changes.length > 0 && (
          <button
            type="button"
            className="audit-entry__toggle"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls={detailsId}
          >
            {open ? 'Ocultar' : 'Ver'} {isCreation ? 'datos' : 'cambios'} ({changes.length})
            <ChevronDown aria-hidden="true" />
          </button>
        )}

        <div className="audit-entry__details" id={detailsId} hidden={!open}>
          <table className="audit-entry__table">
            <thead>
              <tr>
                <th scope="col">Campo</th>
                {isCreation ? (
                  <th scope="col">Valor</th>
                ) : (
                  <>
                    <th scope="col">Antes</th>
                    <th aria-hidden="true" />
                    <th scope="col">Después</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {changes.map((change) => (
                <tr key={change.field}>
                  <th scope="row">{change.label}</th>
                  {isCreation ? (
                    <td>
                      <Value>{change.after}</Value>
                    </td>
                  ) : (
                    <>
                      <td className="audit-entry__before">
                        <Value>{change.before}</Value>
                      </td>
                      <td className="audit-entry__arrow" aria-hidden="true">
                        <ArrowRight />
                      </td>
                      <td className="audit-entry__after">
                        <Value>{change.after}</Value>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </li>
  );
}
