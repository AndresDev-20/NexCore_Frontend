import { KeyRound, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Modal } from '../../../components/Modal/Modal';
import { CopyRow } from './CopyRow';

/** Variables en el orden del contrato (sección 4). */
const ENV_ORDER = ['NEXCORE_ENABLED', 'NEXCORE_INSTALLATION_ID', 'NEXCORE_INSTALLATION_SECRET', 'NEXCORE_LICENSE_PUBLIC_KEY'];

/** La llave pública (PEM, varias líneas) va entre comillas en el .env. */
const envLine = (key, value) => (String(value).includes('\n') ? `${key}="${String(value).trim()}"` : `${key}=${value}`);

/**
 * Credenciales de una instalación, UNA sola vez (al crearla o rotar el
 * secreto). Solo se copian: no se descargan ni se guardan en el navegador.
 * Para cerrar hay que confirmar que se guardaron.
 * result: { installation, credentials: { installationId, installationSecret, env } }
 * reason: 'created' | 'rotated'
 */
export function CredentialsModal({ result, reason, onClose }) {
  return (
    <Modal
      open={Boolean(result)}
      onClose={() => {}}
      dismissible={false}
      size="lg"
      title={reason === 'rotated' ? 'Secreto nuevo' : 'Instalación creada'}
      description={
        result
          ? `Credenciales de ${result.installation.name} (${result.installation.product?.name}). Ponlas en el .env de ese despliegue.`
          : undefined
      }
    >
      {result && <Credentials key={result.credentials.installationSecret} result={result} reason={reason} onClose={onClose} />}
    </Modal>
  );
}

function Credentials({ result, reason, onClose }) {
  const [acknowledged, setAcknowledged] = useState(false);
  const { credentials, installation } = result;
  const env = ENV_ORDER.filter((key) => credentials.env[key] !== undefined)
    .map((key) => envLine(key, credentials.env[key]))
    .join('\n');
  const copied = () => setAcknowledged(true);

  return (
    <div className="prd-creds">
      {reason === 'rotated' && (
        <p className="prd-creds__notice">
          El secreto anterior ya no sirve: hasta que actualices <code>NEXCORE_INSTALLATION_SECRET</code> en el servidor, el producto no podrá hablar con NexCore (sigue
          funcionando con la última licencia guardada).
        </p>
      )}
      <CopyRow label="Archivo .env (todas las variables)" value={env} multiline onCopied={copied} />
      <CopyRow label="NEXCORE_INSTALLATION_ID" value={credentials.installationId} />
      <CopyRow label="NEXCORE_INSTALLATION_SECRET" value={credentials.installationSecret} onCopied={copied} />

      <p className="prd-creds__hint">
        <KeyRound aria-hidden="true" />
        <span>
          Falta <code>NEXCORE_API_URL</code> (la dirección pública de la API de NexCore + <code>/api/v1/integrations</code>). El webhook llegará a{' '}
          <code>{installation.webhookUrl}</code>.
        </span>
      </p>

      <p className="prd-creds__warning">
        <ShieldAlert aria-hidden="true" />
        <span>
          El secreto no se guarda en claro en NexCore: después de cerrar esta ventana no podrás volver a verlo (tendrías que rotarlo). Pégalo directamente en el
          servidor; no lo envíes por chat ni correo.
        </span>
      </p>

      <label className="prd-creds__ack">
        <input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} />
        Ya copié las credenciales
      </label>

      <div className="prd-form__actions">
        <Button onClick={onClose} disabled={!acknowledged}>
          Entendido
        </Button>
      </div>
    </div>
  );
}
