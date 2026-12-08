import { useEffect, useState } from 'react';
import { getLicensePublicKey } from '../../../api/licenses.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Modal } from '../../../components/Modal/Modal';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { errorMessage } from '../../../utils/errors';
import { CopyRow } from './CopyRow';

/**
 * Llave pública con la que los productos verifican sus licencias
 * (NEXCORE_LICENSE_PUBLIC_KEY). Es pública: verlas no da acceso a nada;
 * la privada nunca sale del servidor.
 */
export function PublicKeyModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} size="lg" title="Llave pública de licencias" description="Los productos la usan para comprobar que una licencia la firmó NexCore.">
      {open && <PublicKey onClose={onClose} />}
    </Modal>
  );
}

function PublicKey({ onClose }) {
  const [state, setState] = useState({ key: null, error: null });

  useEffect(() => {
    let active = true;
    getLicensePublicKey()
      .then((key) => active && setState({ key, error: null }))
      .catch((error) => active && setState({ key: null, error }));
    return () => {
      active = false;
    };
  }, []);

  const { key, error } = state;

  return (
    <div className="prd-creds">
      {error ? (
        <Alert tone="danger" title="No se pudo cargar la llave">
          {errorMessage(error)}
        </Alert>
      ) : !key ? (
        <Skeleton height="160px" radius="10px" />
      ) : (
        <>
          {key.derivedForDevelopment && (
            <Alert tone="warning" title="Llave de desarrollo">
              Este servidor no tiene configurada <code>LICENSE_SIGNING_SEED</code>: la llave se deriva de otra variable y solo sirve para desarrollo y pruebas.
            </Alert>
          )}
          <p className="prd-creds__hint">
            <span>
              Ya viene incluida en las credenciales de cada instalación nueva. Úsala aquí si un producto perdió su <code>.env</code> o para comprobar que tiene la misma
              huella.
            </span>
          </p>
          <CopyRow label="NEXCORE_LICENSE_PUBLIC_KEY" value={key.publicKeyPem.trim()} multiline />
          <dl className="prd-facts prd-facts--compact">
            <div>
              <dt>Algoritmo</dt>
              <dd>
                {key.algorithm} ({key.curve})
              </dd>
            </div>
            <div>
              <dt>Huella (kid)</dt>
              <dd className="prd-code">{key.keyId}</dd>
            </div>
          </dl>
        </>
      )}
      <div className="prd-form__actions">
        <Button onClick={onClose}>Cerrar</Button>
      </div>
    </div>
  );
}
