import { RouterProvider } from 'react-router-dom';
import { router } from './routes/router';

/** Raíz de la aplicación: entrega el control al router. */
function App() {
  return <RouterProvider router={router} />;
}

export default App;
