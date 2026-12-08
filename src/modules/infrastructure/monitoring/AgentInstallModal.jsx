import { Copy } from 'lucide-react';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { copyText } from '../../../utils/clipboard';

/** Bloque de código con botón de copiar. */
export function CodeBlock({ text, label = 'Copiar' }) {
  const toast = useToast();
  const copy = async () => {
    if (await copyText(text)) toast.success('Copiado al portapapeles.');
    else toast.error('Selecciónalo y cópialo con Ctrl+C.', { title: 'No se pudo copiar' });
  };
  return (
    <pre className="mon-code">
      <code>{text}</code>
      <span className="mon-code__copy">
        <Button variant="ghost" size="sm" icon={Copy} iconOnly title={label} aria-label={label} onClick={copy} />
      </span>
    </pre>
  );
}

/**
 * Instrucciones de instalación del agente con la credencial recién generada
 * (Fase 29). El secreto se muestra SOLO aquí: al cerrar no se puede volver a ver.
 * install: { monitorId, secret, scriptUrl, env, commands }
 */
export function AgentInstallModal({ install, serverName, onClose }) {
  const commands = install?.commands.filter((c) => !c.startsWith('sudo nano')) ?? [];
  return (
    <Modal open={Boolean(install)} onClose={onClose} dismissible={false} size="lg" title={`Instalar el agente en ${serverName}`} description="Bash + curl, sin dependencias. Envía CPU, memoria, disco, carga y tiempo encendido cada 5 minutos.">
      {install && (
        <div className="mon-install">
          <Alert tone="warning" title="Copia la configuración ahora">
            El secreto se muestra solo esta vez y NexCore no lo guarda. Si lo pierdes, genera una credencial nueva (la anterior deja de funcionar).
          </Alert>

          <section className="mon-install__step">
            <h4 className="mon-install__title">1. Configuración (3 líneas)</h4>
            <p className="mon-install__text">Pégalas en el archivo /etc/nexcore-agent.env del servidor (paso 2).</p>
            <CodeBlock text={install.env} label="Copiar la configuración" />
          </section>

          <section className="mon-install__step">
            <h4 className="mon-install__title">2. Instalación en el servidor</h4>
            <p className="mon-install__text">En el servidor, con un usuario con sudo. El agente corre con un usuario de sistema sin privilegios.</p>
            <CodeBlock text={commands.slice(0, 3).join('\n')} label="Copiar los comandos de instalación" />
            <p className="mon-install__text">Luego abre el archivo, pega la configuración del paso 1 y guarda (así el secreto no queda en el historial de la terminal):</p>
            <CodeBlock text="sudo nano /etc/nexcore-agent.env" label="Copiar el comando" />
          </section>

          <section className="mon-install__step">
            <h4 className="mon-install__title">3. Probar y programar</h4>
            <p className="mon-install__text">La prueba debe terminar con «Respuesta 201». Después, el cron lo ejecuta cada 5 minutos.</p>
            <CodeBlock text={commands.slice(3).join('\n')} label="Copiar los comandos de prueba y cron" />
          </section>

          {!install.scriptUrl.startsWith('https://') && (
            <Alert tone="warning" title="La API no usa HTTPS">
              El agente exige https:// porque el secreto viaja en cada reporte. En producción, NexCore se sirve con HTTPS detrás de Nginx.
            </Alert>
          )}

          <div className="infra-form__actions">
            <Button onClick={onClose}>Listo, ya lo copié</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
