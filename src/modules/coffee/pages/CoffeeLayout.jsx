import { Coffee } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Tabs } from '../../../components/Tabs/Tabs';
import { BeanRain } from '../components/BeanRain';
import { COFFEE_TABS } from '../coffee-tabs';
import { useCoffeeLookups } from '../hooks/useCoffeeLookups';
import '../Coffee.css';

/**
 * NexCoffe (Fase 34): el cultivo de café del dueño, aparte de Nexoon. Lleva
 * su propio tono (verde cafetal y rojo cereza) y comparte con sus páginas las
 * listas de los formularios y la lluvia de granos al registrar.
 */
export function CoffeeLayout() {
  const { pathname } = useLocation();
  const { lookups, reload } = useCoffeeLookups();
  const [burst, setBurst] = useState(0);
  const celebrate = useCallback(() => setBurst((n) => n + 1), []);
  const context = useMemo(() => ({ lookups, reloadLookups: reload, celebrate }), [lookups, reload, celebrate]);

  return (
    <div className="coffee coffee-page">
      <header className="coffee-page__header">
        <span className="coffee-page__mark" aria-hidden="true">
          <Coffee />
        </span>
        <div>
          <h2 className="coffee-page__title">
            Nex<span>Coffe</span>
          </h2>
          <p className="coffee-page__subtitle">Tu cultivo de café: los lotes, lo que se invierte, la cosecha, las ventas y la ganancia.</p>
        </div>
      </header>

      <Tabs label="Secciones de NexCoffe" items={COFFEE_TABS} />

      <div className="coffee-page__content" key={pathname.split('/').slice(0, 3).join('/')}>
        <Outlet context={context} />
      </div>
      <BeanRain burst={burst} />
    </div>
  );
}
