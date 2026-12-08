import { ArrowRight, ArrowRightLeft, Ban, Pencil, Plus, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAccountBalances, getFinancialAccount, listTransfers, voidTransfer } from '../../../api/finance.api';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DataTable } from '../../../components/DataTable/DataTable';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { Switch } from '../../../components/Switch/Switch';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney, formatRate } from '../../../utils/format';
import { AccountFormModal } from '../components/AccountFormModal';
import { TransferModal } from '../components/TransferModal';
import { VoidReasonModal } from '../components/VoidReasonModal';
import { accountType, isNegative } from '../finance-labels';
import { useFinanceLookups } from '../hooks/useFinanceLookups';

const TRANSFERS_PAGE_SIZE = 8;

/** Cuentas: saldo de cada banco, caja y billetera; crear y editar cuentas; traslados. */
export function AccountsPage() {
  const { can } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { lookups, reload: reloadLookups } = useFinanceLookups();
  const canManage = can('finance.approve');
  const canVoid = can('finance.void');

  const [includeInactive, setIncludeInactive] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [balances, setBalances] = useState(null);
  const [transfers, setTransfers] = useState({ rows: [], meta: null, loading: true });
  const [transferPage, setTransferPage] = useState(1);
  const [formState, setFormState] = useState(null);
  const [transferOpen, setTransferOpen] = useState(false);
  const [voidTarget, setVoidTarget] = useState(null);

  useEffect(() => {
    let active = true;
    getAccountBalances({ includeInactive })
      .then((data) => active && setBalances(data))
      .catch((error) => {
        if (!active) return;
        setBalances({ accounts: [], totalsByCurrency: [] });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar las cuentas' });
      });
    return () => {
      active = false;
    };
  }, [includeInactive, refreshKey, toast]);

  useEffect(() => {
    let active = true;
    listTransfers({ page: transferPage, limit: TRANSFERS_PAGE_SIZE })
      .then(({ rows, meta }) => active && setTransfers({ rows, meta, loading: false }))
      .catch(() => active && setTransfers({ rows: [], meta: null, loading: false }));
    return () => {
      active = false;
    };
  }, [transferPage, refreshKey]);

  const refresh = () => setRefreshKey((k) => k + 1);
  const activeAccounts = lookups?.accounts ?? [];

  const openEdit = async (accountId) => {
    try {
      setFormState({ mode: 'edit', account: await getFinancialAccount(accountId) });
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo abrir la cuenta' });
    }
  };

  const confirmVoid = async (reason) => {
    const transfer = voidTarget;
    await voidTransfer(transfer.id, reason);
    toast.success(`Traslado ${transfer.code} anulado: se registró el movimiento compensatorio con fecha de hoy.`);
    setVoidTarget(null);
    refresh();
  };

  const transferColumns = [
    { key: 'date', header: 'Fecha', render: (t) => <span className="tabular-nums">{formatDateOnly(t.transferDate)}</span> },
    { key: 'code', header: 'Código', render: (t) => <span className="finance-code">{t.code}</span> },
    {
      key: 'route',
      header: 'Traslado',
      render: (t) => (
        <span className="finance-route">
          <span>{t.fromAccount.name}</span>
          <ArrowRight aria-hidden="true" />
          <span>{t.toAccount.name}</span>
        </span>
      ),
    },
    {
      key: 'amount',
      header: 'Monto',
      align: 'right',
      render: (t) => (
        <span className="finance-cell finance-cell--end">
          <span className="finance-cell__main tabular-nums">{formatMoney(t.amountFrom, t.fromAccount.currencyCode)}</span>
          {t.fromAccount.currencyCode !== t.toAccount.currencyCode && (
            <span className="finance-cell__meta tabular-nums">
              llegaron {formatMoney(t.amountTo, t.toAccount.currencyCode)} · tasa {formatRate(t.exchangeRate)}
            </span>
          )}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Estado',
      render: (t) =>
        t.status === 'void' ? (
          <Badge tone="danger" dot>
            Anulado
          </Badge>
        ) : (
          <Badge tone="success" dot>
            Confirmado
          </Badge>
        ),
    },
  ];
  if (canVoid) {
    transferColumns.push({
      key: 'actions',
      header: '',
      align: 'right',
      render: (t) =>
        t.status === 'confirmed' && (
          <Button variant="ghost" size="sm" icon={Ban} iconOnly title="Anular" aria-label={`Anular ${t.code}`} onClick={() => setVoidTarget(t)} />
        ),
    });
  }

  return (
    <>
      <div className="finance-toolbar">
        <label className="finance-toggle">
          <Switch checked={includeInactive} label="Ver desactivadas" onChange={setIncludeInactive} />
          <span>Ver desactivadas</span>
        </label>
        {canManage && (
          <div className="finance-toolbar__actions">
            <Button variant="secondary" icon={ArrowRightLeft} onClick={() => setTransferOpen(true)} disabled={activeAccounts.length < 2}
              title={activeAccounts.length < 2 ? 'Se necesitan al menos dos cuentas activas' : undefined}>
              Trasladar
            </Button>
            <Button icon={Plus} onClick={() => setFormState({ mode: 'create' })} disabled={!lookups}>
              Nueva cuenta
            </Button>
          </div>
        )}
      </div>

      {!balances ? (
        <div className="finance-account-grid">
          <Skeleton height="148px" />
          <Skeleton height="148px" />
          <Skeleton height="148px" />
        </div>
      ) : balances.accounts.length === 0 ? (
        <Card>
          <EmptyState
            icon={Wallet}
            title="Aún no hay cuentas"
            description={canManage ? 'Crea las cuentas de banco, caja y billeteras para registrar pagos y ver sus saldos.' : 'Quien administra las finanzas debe crearlas.'}
            action={canManage && <Button icon={Plus} onClick={() => setFormState({ mode: 'create' })}>Nueva cuenta</Button>}
          />
        </Card>
      ) : (
        <>
          <div className="finance-account-grid">
            {balances.accounts.map((account, index) => {
              const { label, icon: Icon } = accountType(account.type);
              return (
                <article
                  key={account.id}
                  className={`finance-account${account.isActive ? '' : ' finance-account--inactive'}`}
                  style={{ '--i': index }}
                >
                  <button type="button" className="finance-account__open" onClick={() => navigate(`/finance/accounts/${account.id}`)} aria-label={`Ver el extracto de ${account.name}`} />
                  <header className="finance-account__header">
                    <span className="finance-account__icon" aria-hidden="true">
                      <Icon />
                    </span>
                    <span className="finance-account__name">
                      {account.name}
                      <span className="finance-account__type">
                        {label}
                        {account.bankName ? ` · ${account.bankName}` : ''}
                        {account.accountLast4 ? ` · ****${account.accountLast4}` : ''}
                      </span>
                    </span>
                    {canManage && (
                      <Button variant="ghost" size="sm" icon={Pencil} iconOnly title="Editar" aria-label={`Editar ${account.name}`} className="finance-account__edit" onClick={() => openEdit(account.id)} />
                    )}
                  </header>
                  <p className={`finance-account__balance tabular-nums${isNegative(account.balance) ? ' finance-account__balance--negative' : ''}`}>
                    {account.balance === null ? 'Sin saldo aún' : formatMoney(account.balance, account.currencyCode)}
                  </p>
                  <footer className="finance-account__footer">
                    <span>Saldo de hoy</span>
                    {!account.isActive && <Badge>Desactivada</Badge>}
                    <span className="finance-account__link">
                      Ver extracto <ArrowRight aria-hidden="true" />
                    </span>
                  </footer>
                </article>
              );
            })}
          </div>
          <div className="finance-account-totals">
            {balances.totalsByCurrency.map((total) => (
              <span key={total.currencyCode} className="finance-account-totals__item">
                Total {total.currencyCode}
                <strong className={`tabular-nums${isNegative(total.balance) ? ' finance-account__balance--negative' : ''}`}>
                  {formatMoney(total.balance, total.currencyCode)}
                </strong>
              </span>
            ))}
          </div>
        </>
      )}

      <Card title="Traslados" subtitle="Dinero que se movió entre las cuentas de Nexoon" flush>
        <DataTable
          caption="Traslados entre cuentas"
          columns={transferColumns}
          rows={transfers.rows}
          loading={transfers.loading}
          skeletonRows={3}
          pagination={transfers.meta}
          onPageChange={setTransferPage}
          empty={{ icon: ArrowRightLeft, title: 'Aún no hay traslados', description: canManage ? 'Usa "Trasladar" para mover dinero entre tus cuentas.' : undefined }}
        />
      </Card>

      <AccountFormModal
        state={formState}
        currencies={lookups?.currencies ?? []}
        baseCurrency={lookups?.baseCurrency}
        onClose={() => setFormState(null)}
        onSaved={() => {
          setFormState(null);
          reloadLookups();
          refresh();
        }}
      />

      <TransferModal
        open={transferOpen}
        accounts={activeAccounts}
        onClose={() => setTransferOpen(false)}
        onSaved={() => {
          setTransferOpen(false);
          setTransferPage(1);
          refresh();
        }}
      />

      <VoidReasonModal
        open={Boolean(voidTarget)}
        title={`¿Anular el traslado ${voidTarget?.code ?? ''}?`}
        consequence="El traslado no se borra: queda anulado y se registra el movimiento contrario con la fecha de hoy. Los saldos de fechas pasadas no cambian."
        confirmLabel="Anular traslado"
        onConfirm={confirmVoid}
        onClose={() => setVoidTarget(null)}
      />
    </>
  );
}
