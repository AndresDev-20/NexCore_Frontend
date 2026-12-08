import { Check, Copy } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { useToast } from '../../../hooks/useToast';
import { copyText, selectContents } from '../../../utils/clipboard';

/** Un valor con su botón de copiar (si el navegador no deja, queda seleccionado). */
export function CopyRow({ label, value, multiline = false, onCopied }) {
  const toast = useToast();
  const ref = useRef(null);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (await copyText(value)) {
      setCopied(true);
      onCopied?.();
      window.setTimeout(() => setCopied(false), 2000);
      return;
    }
    selectContents(ref.current);
    toast.warning('Tu navegador no permitió copiar automáticamente. El texto quedó seleccionado: cópialo con Ctrl+C.', { title: 'Copia manual' });
  };

  return (
    <div className="prd-creds__row">
      <div className="prd-creds__head">
        <span className="prd-creds__label">{label}</span>
        <Button variant="ghost" size="sm" icon={copied ? Check : Copy} onClick={copy} aria-label={`Copiar ${label}`}>
          {copied ? 'Copiado' : 'Copiar'}
        </Button>
      </div>
      <code ref={ref} className={`prd-creds__value${multiline ? ' prd-creds__value--block' : ''}`}>
        {value}
      </code>
    </div>
  );
}
