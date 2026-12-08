import { Copy } from 'lucide-react';
import { Button } from '../../../components/Button/Button';
import { useToast } from '../../../hooks/useToast';
import { copyText } from '../../../utils/clipboard';

/**
 * Texto con botón de copiar. Se usa para "Dónde están las credenciales": se
 * muestra como texto y nunca como enlace, para no abrir direcciones guardadas.
 */
export function CopyableText({ text, label = 'Copiar' }) {
  const toast = useToast();
  if (!text) return <span className="infra-cell__none">Sin indicar</span>;

  const copy = async () => {
    if (await copyText(text)) toast.success('Copiado al portapapeles.');
    else toast.error('Selecciónalo y cópialo con Ctrl+C.', { title: 'No se pudo copiar' });
  };

  return (
    <span className="infra-copy">
      <span className="infra-copy__text">{text}</span>
      <Button variant="ghost" size="sm" icon={Copy} iconOnly title={label} aria-label={label} onClick={copy} />
    </span>
  );
}
