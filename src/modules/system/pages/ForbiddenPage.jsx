import { ArrowLeft, Home, ShieldOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import './ForbiddenPage.css';

/** 403: el usuario no tiene permiso para este módulo. */
export function ForbiddenPage() {
  const navigate = useNavigate();

  return (
    <section className="forbidden">
      <span className="forbidden__icon" aria-hidden="true">
        <span className="forbidden__pulse" />
        <ShieldOff />
      </span>
      <p className="forbidden__code">Error 403</p>
      <h2 className="forbidden__title">No tienes acceso a este módulo</h2>
      <p className="forbidden__text">
        Tu rol no incluye el permiso necesario. Si crees que deberías tenerlo, pídeselo al
        administrador de NexCore.
      </p>
      <div className="forbidden__actions">
        <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(-1)}>
          Volver
        </Button>
        <Button icon={Home} onClick={() => navigate('/')}>
          Ir al inicio
        </Button>
      </div>
    </section>
  );
}
