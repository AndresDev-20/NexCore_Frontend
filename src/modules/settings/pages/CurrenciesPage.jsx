import { useState } from 'react';
import { listCurrencies } from '../../../api/currencies.api';
import { useAsync } from '../../../hooks/useAsync';
import { useAuth } from '../../../hooks/useAuth';
import { CurrencyList } from '../components/currencies/CurrencyList';
import { EffectiveRates } from '../components/currencies/EffectiveRates';
import { RateFormModal } from '../components/currencies/RateFormModal';
import { RateHistory } from '../components/currencies/RateHistory';
import { LoadError, LoadingCards } from '../components/LoadState';
import '../components/currencies/Currencies.css';
import './SettingsLayout.css';

/** Pestaña Monedas: monedas de la empresa, tasas vigentes e historial. */
export function CurrenciesPage() {
  const { user, can } = useAuth();
  const canManage = can('settings.manage');
  const { data: currencies, error, loading, reload } = useAsync(listCurrencies);

  // Cambia cada vez que se registra o corrige una tasa: recarga tasas vigentes e historial.
  const [refreshKey, setRefreshKey] = useState(0);
  const [rateModal, setRateModal] = useState({ open: false, rate: null, currency: null });

  if (loading && !currencies) return <LoadingCards count={3} />;
  if (error) return <LoadError error={error} onRetry={reload} />;

  const base = currencies.find((c) => c.isBase);
  const foreignActive = currencies.filter((c) => c.isActive && !c.isBase);

  const openCreate = (currency = null) => setRateModal({ open: true, rate: null, currency });
  const openEdit = (rate) => setRateModal({ open: true, rate, currency: rate.currencyCode });
  const closeModal = () => setRateModal((prev) => ({ ...prev, open: false }));

  return (
    <div className="settings-form">
      <CurrencyList currencies={currencies} canManage={canManage} onChanged={reload} />

      <EffectiveRates
        currencies={foreignActive}
        baseCurrency={base?.code}
        refreshKey={refreshKey}
        canManage={canManage}
        onRegister={openCreate}
      />

      <RateHistory
        currencies={currencies}
        baseCurrency={base?.code}
        refreshKey={refreshKey}
        canManage={canManage && foreignActive.length > 0}
        onCreate={openCreate}
        onEdit={openEdit}
      />

      <RateFormModal
        open={rateModal.open}
        rate={rateModal.rate}
        currencies={rateModal.rate ? currencies.filter((c) => c.code === rateModal.rate.currencyCode) : foreignActive}
        defaultCurrency={rateModal.currency}
        baseCurrency={base?.code}
        timeZone={user.company.timezone}
        onClose={closeModal}
        onSaved={() => {
          closeModal();
          setRefreshKey((key) => key + 1);
        }}
      />
    </div>
  );
}
