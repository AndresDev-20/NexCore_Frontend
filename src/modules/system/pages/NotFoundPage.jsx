import { ArrowLeft, Home } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import './NotFoundPage.css';

/** 404: ruta inexistente dentro de NexCore. */
export function NotFoundPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <section className="not-found">
      <p className="not-found__code" aria-hidden="true">
        4<span className="not-found__orbit">0</span>4
      </p>
      <h2 className="not-found__title">Esta página no existe</h2>
      <p className="not-found__text">
        No encontramos <code>{pathname}</code>. Revisa la dirección o vuelve al inicio.
      </p>
      <div className="not-found__actions">
        <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(-1)}>
          Volver
        </Button>
        <Button icon={Home} onClick={() => navigate('/')}>
          Ir al dashboard
        </Button>
      </div>
    </section>
  );
}
