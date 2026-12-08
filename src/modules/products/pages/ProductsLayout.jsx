import { Outlet, useLocation } from 'react-router-dom';
import { Tabs } from '../../../components/Tabs/Tabs';
import { useAuth } from '../../../hooks/useAuth';
import { PRODUCT_TABS } from '../product-tabs';
import '../Products.css';

/** Módulo Productos y licencias: encabezado, pestañas según permisos y contenido. */
export function ProductsLayout() {
  const { pathname } = useLocation();
  const { can } = useAuth();
  const tabs = PRODUCT_TABS.filter((tab) => can(tab.permission));

  return (
    <div className="products-page">
      <header className="products-page__header">
        <h2 className="products-page__title">Productos y licencias</h2>
        <p className="products-page__subtitle">Los productos de Nexoon, sus planes y precios, dónde están instalados y qué plan tiene cada cliente.</p>
      </header>

      {tabs.length > 1 && <Tabs label="Secciones de Productos y licencias" items={tabs.map((tab) => ({ to: tab.to, label: tab.label, icon: tab.icon, end: tab.end }))} />}

      <div className="products-page__content" key={pathname}>
        <Outlet />
      </div>
    </div>
  );
}
