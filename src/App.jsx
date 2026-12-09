import { RouterProvider } from 'react-router-dom';
import { IntroOverlay } from './components/IntroOverlay/IntroOverlay';
import { router } from './routes/router';

/** Raíz de la aplicación: entrega el control al router. */
function App() {
  return (
    <>
      <RouterProvider router={router} />
      {/* Fase 32: pantalla de entrada de andres.dev (una vez por sesión del navegador). */}
      <IntroOverlay />
    </>
  );
}

export default App;
