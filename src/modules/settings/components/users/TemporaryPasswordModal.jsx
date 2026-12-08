import { Check, Copy, KeyRound, ShieldAlert } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '../../../../components/Button/Button';
import { Modal } from '../../../../components/Modal/Modal';
import { useToast } from '../../../../hooks/useToast';
import { copyText, selectContents } from '../../../../utils/clipboard';
import './Users.css';

/**
 * Muestra la contraseña temporal UNA sola vez, con botón de copiar.
 * Para cerrar hay que confirmar que se guardó: después no se puede recuperar.
 *
 * result: { user, temporaryPassword, reason: 'created' | 'reset' }
 */
export function TemporaryPasswordModal({ result, onClose }) {
  return (
    <Modal
      open={Boolean(result)}
      onClose={() => {}}
      dismissible={false}
      size="sm"
      title={result?.reason === 'reset' ? 'Contraseña restablecida' : 'Usuario creado'}
      description="Entrega esta contraseña temporal a la persona por un canal privado. Deberá cambiarla al ingresar."
    >
      {result && <TemporaryPassword key={result.temporaryPassword} result={result} onClose={onClose} />}
    </Modal>
  );
}

function TemporaryPassword({ result, onClose }) {
  const toast = useToast();
  const valueRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const { user, temporaryPassword } = result;

  const copy = async () => {
    if (await copyText(temporaryPassword)) {
      setCopied(true);
      setAcknowledged(true);
      window.setTimeout(() => setCopied(false), 2000);
      return;
    }
    // El navegador bloqueó el portapapeles: se deja seleccionada para copiar a mano.
    selectContents(valueRef.current);
    toast.warning('Tu navegador no permitió copiar automáticamente. La contraseña quedó seleccionada: cópiala con Ctrl+C.', {
      title: 'Copia manual',
    });
  };

  return (
    <div className="temp-password">
      <dl className="temp-password__user">
        <div>
          <dt>Usuario</dt>
          <dd>{user.username}</dd>
        </div>
        {user.email && (
          <div>
            <dt>Correo</dt>
            <dd>{user.email}</dd>
          </div>
        )}
      </dl>

      <div className="temp-password__box">
        <KeyRound className="temp-password__icon" aria-hidden="true" />
        <code ref={valueRef} className="temp-password__value" aria-label="Contraseña temporal">
          {temporaryPassword}
        </code>
        <Button
          variant="secondary"
          size="sm"
          icon={copied ? Check : Copy}
          onClick={copy}
          className={copied ? 'temp-password__copy--done' : ''}
        >
          {copied ? 'Copiada' : 'Copiar'}
        </Button>
      </div>

      <p className="temp-password__warning">
        <ShieldAlert aria-hidden="true" />
        Por seguridad no se guarda en ningún lugar: después de cerrar esta ventana no podrás volver a verla
        (tendrías que restablecerla).
      </p>

      <label className="temp-password__ack">
        <input
          type="checkbox"
          checked={acknowledged}
          onChange={(event) => setAcknowledged(event.target.checked)}
        />
        Ya la copié o la anoté
      </label>

      <div className="settings-form__actions">
        <Button onClick={onClose} disabled={!acknowledged}>
          Entendido
        </Button>
      </div>
    </div>
  );
}
