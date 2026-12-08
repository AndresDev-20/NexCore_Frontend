import { useAuth } from '../../../hooks/useAuth';
import { CategoryTree } from '../components/catalogs/CategoryTree';
import { PaymentMethodList } from '../components/catalogs/PaymentMethodList';
import './SettingsLayout.css';

/** Pestaña Catálogos: categorías de ingresos/gastos y métodos de pago. */
export function CatalogsPage() {
  const { can } = useAuth();
  const canManage = can('settings.manage');

  return (
    <div className="settings-form">
      <CategoryTree canManage={canManage} />
      <PaymentMethodList canManage={canManage} />
    </div>
  );
}
