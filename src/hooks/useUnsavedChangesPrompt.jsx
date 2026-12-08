import { useEffect } from 'react';
import { useBlocker } from 'react-router-dom';
import { Button } from '../components/Button/Button';
import { Modal } from '../components/Modal/Modal';

/**
 * Evita perder cambios sin guardar:
 * - Navegación dentro de la app → modal de confirmación.
 * - Cerrar o recargar la pestaña → aviso nativo del navegador.
 *
 *   const prompt = useUnsavedChangesPrompt(isDirty);
 *   return <>{form}{prompt}</>;
 */
export function useUnsavedChangesPrompt(when) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => when && currentLocation.pathname !== nextLocation.pathname
  );

  useEffect(() => {
    if (!when) return undefined;
    const onBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [when]);

  return (
    <Modal
      open={blocker.state === 'blocked'}
      onClose={() => blocker.reset?.()}
      title="¿Salir sin guardar?"
      description="Tienes cambios sin guardar en este formulario. Si sales, se perderán."
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={() => blocker.reset?.()}>
            Seguir editando
          </Button>
          <Button variant="danger" onClick={() => blocker.proceed?.()}>
            Salir sin guardar
          </Button>
        </>
      }
    />
  );
}
