import { ArrowLeft, ArrowUpDown, Ban, Building2, Check, CirclePause, CirclePlay, CreditCard, History, Package, Server } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getLicense, getLicenseLookups } from '../../../api/licenses.api';
import { getProduct } from '../../../api/products.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatDateTime, formatNumber } from '../../../utils/format';
import { SERVICE_CYCLES } from '../../contracts/contract-labels';
import { ChangePlanModal } from '../components/ChangePlanModal';
import { LicenseActionModal } from '../components/LicenseActionModal';
import { LicenseStatusBadge } from '../components/LicenseStatusBadge';
import { LICENSE_EVENTS, LICENSE_STATUSES, PLAN_LABELS, STATUS_SOURCES, limitText, priceText } from '../product-labels';
import { AuditHistoryCard } from '../../settings/components/audit/AuditHistoryCard';

const BackLink = () => (
  <Link to="/products/licenses" className="prd-detail__back">
    <ArrowLeft aria-hidden="true" /> Licencias
  </Link>
);

/**
 * Ficha de una licencia: estado (el que ve el producto), plan con sus
 * funcionalidades y límites frente al uso reportado, cobro (contrato y
 * servicio recurrente), vigencia e historial. Con licenses.manage:
 * suscribir, cambiar plan, suspender, reactivar y cancelar.
 */
export function LicenseDetailPage() {
  const { id } = useParams();
  const { can } = useAuth();
  const canManage = can('licenses.manage');

  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ license: null, product: null, error: null });
  const [lookups, setLookups] = useState(null);
  const [action, setAction] = useState(null);
  const [planMode, setPlanMode] = useState(null);

  useEffect(() => {
    let active = true;
    getLicense(id)
      .then(async (license) => {
        // Nombres de las funcionalidades y unidades de los límites, del manifiesto vigente del producto.
        const product = await getProduct(license.product.id).catch(() => null);
        if (active) setState({ license, product, error: null });
      })
      .catch((error) => active && setState((s) => ({ ...s, error: errorMessage(error) })));
    return () => {
      active = false;
    };
  }, [id, version]);

  useEffect(() => {
    if (!canManage) return undefined;
    let active = true;
    getLicenseLookups()
      .then((data) => active && setLookups(data))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [canManage, version]);

  const refresh = () => setVersion((v) => v + 1);
  const { license, product, error } = state;

  if (error && !license) {
    return (
      <div className="prd-detail">
        <BackLink />
        <Alert tone="danger" title="No se pudo abrir la licencia">
          {error}
        </Alert>
      </div>
    );
  }
  if (!license) {
    return (
      <div className="prd-detail">
        <BackLink />
        <Skeleton height="150px" />
        <div className="prd-detail__columns">
          <Skeleton height="300px" />
          <Skeleton height="300px" />
        </div>
      </div>
    );
  }

  const featureNames = new Map((product?.manifest?.features ?? []).map((f) => [f.key, f.name]));
  const limitInfo = new Map((product?.manifest?.limits ?? []).map((l) => [l.key, l]));
  const planName = product?.plans?.find((p) => p.code === license.planCode)?.name ?? license.plan?.name ?? PLAN_LABELS[license.planCode];
  const open = license.status !== 'cancelled';
  const usage = license.usage?.values ?? null;
  const lookupProduct = lookups?.products.find((p) => p.id === license.product.id) ?? null;
  const clientContracts = (lookups?.contracts ?? []).filter((c) => c.clientId === license.client.id);
  const service = license.recurringService;

  return (
    <div className="prd-detail">
      <BackLink />

      <Card className={`prd-hero prd-hero--lic-${license.effectiveStatus}`}>
        <div className="prd-hero__top">
          <div className="prd-hero__heading">
            <div className="prd-hero__eyebrow">
              <LicenseStatusBadge license={license} />
              <Badge>Plan {planName}</Badge>
              {license.isTrial ? <Badge tone="primary">Prueba</Badge> : <Badge>{priceText(license.price)}</Badge>}
            </div>
            <h3 className="prd-hero__title">{license.client.name}</h3>
            <div className="prd-hero__meta">
              <Link to={`/products/${license.product.id}`}>
                <Package aria-hidden="true" />
                {license.product.name}
              </Link>
              <Link to={`/products/installations/${license.installation.id}`}>
                <Server aria-hidden="true" />
                {license.installation.name}
                {license.installation.tenancy === 'multi' ? ` · ${license.tenant.tenantRef}` : ''}
              </Link>
              {can('clients.read') && (
                <Link to={`/clients/${license.client.id}`}>
                  <Building2 aria-hidden="true" />
                  Ficha del cliente
                </Link>
              )}
            </div>
          </div>
          {canManage && open && (
            <div className="prd-hero__actions">
              {license.isTrial && (
                <Button icon={CreditCard} onClick={() => setPlanMode('subscribe')} disabled={!lookups}>
                  Suscribir
                </Button>
              )}
              <Button variant="secondary" icon={ArrowUpDown} onClick={() => setPlanMode('change')} disabled={!lookups}>
                Cambiar plan
              </Button>
              {license.status === 'suspended' ? (
                <Button variant="secondary" icon={CirclePlay} onClick={() => setAction('reactivate')}>
                  Reactivar
                </Button>
              ) : (
                <Button variant="ghost" icon={CirclePause} onClick={() => setAction('suspend')}>
                  Suspender
                </Button>
              )}
              <Button variant="ghost" icon={Ban} onClick={() => setAction('cancel')}>
                Cancelar
              </Button>
            </div>
          )}
        </div>

        {license.status === 'past_due' && (
          <Alert tone="warning" title="Pago vencido">
            El producto funciona con un aviso hasta el {formatDateOnly(license.graceUntil)}; si no se paga, se suspende. Al registrar el pago en Finanzas vuelve a estar activa en la
            siguiente revisión.
          </Alert>
        )}
        {license.status === 'suspended' && (
          <Alert tone="danger" title={`Suspendida ${license.statusSource === 'auto' ? 'por el proceso de pagos' : 'a mano'}`}>
            {license.suspendedReason}
            <br />
            El producto está en solo lectura.
          </Alert>
        )}
        {license.status === 'cancelled' && (
          <Alert tone="info" title={`Cancelada el ${formatDateOnly(license.cancelledOn)}`}>
            {license.cancellationReason}
          </Alert>
        )}
      </Card>

      <div className="prd-detail__columns">
        <div className="prd-detail__stack">
          <Card title={`Plan ${planName}`} subtitle="Lo que el producto habilita con esta licencia (resuelto con el manifiesto).">
            <ul className="prd-features">
              {(license.plan?.features ?? []).map((key) => (
                <li key={key}>
                  <Check aria-hidden="true" />
                  <span>{featureNames.get(key) ?? key}</span>
                  <span className="prd-code">{key}</span>
                </li>
              ))}
              {!license.plan?.features?.length && <li className="prd-cell__none">Sin funcionalidades declaradas.</li>}
            </ul>
            {Object.keys(license.plan?.limits ?? {}).length > 0 && (
              <dl className="prd-facts prd-facts--compact prd-limits">
                {Object.entries(license.plan.limits).map(([key, value]) => (
                  <div key={key}>
                    <dt>{limitInfo.get(key)?.name ?? key}</dt>
                    <dd className={value === null ? 'prd-matrix__unlimited' : 'tabular-nums'}>{limitText(value, limitInfo.get(key)?.unit)}</dd>
                  </div>
                ))}
              </dl>
            )}
            <div className="prd-usage-block">
              <h4 className="prd-form__title">Uso reportado</h4>
              {usage && Object.keys(usage).length ? (
                <>
                  <dl className="prd-usage">
                    {Object.entries(usage).map(([metric, value]) => (
                      <div key={metric}>
                        <dt className="prd-code">{metric}</dt>
                        <dd className="tabular-nums">{formatNumber(value)}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="prd-muted">Último reporte: {formatDateTime(license.usage.reportedAt)} · solo conteos, nunca datos de los clientes del producto.</p>
                </>
              ) : (
                <p className="prd-muted">El producto aún no ha reportado uso para esta cuenta.</p>
              )}
            </div>
          </Card>

          <Card title="Historial" subtitle="Cada cambio de estado o de plan, quién lo hizo y por qué.">
            <ol className="prd-timeline">
              {license.events.map((event) => (
                <li key={event.id} className="prd-timeline__item">
                  <span className="prd-timeline__dot" aria-hidden="true">
                    <History />
                  </span>
                  <div className="prd-cell">
                    <span className="prd-cell__main">
                      {LICENSE_EVENTS[event.event] ?? event.event}
                      {event.fromPlan && event.fromPlan !== event.toPlan && ` · ${PLAN_LABELS[event.fromPlan]} → ${PLAN_LABELS[event.toPlan]}`}
                    </span>
                    <span className="prd-cell__meta">
                      {formatDateTime(event.occurredAt)} · {event.user ? event.user.fullName : 'Proceso automático'}
                      {event.fromStatus && event.fromStatus !== event.toStatus && ` · ${LICENSE_STATUSES[event.fromStatus].label} → ${LICENSE_STATUSES[event.toStatus].label}`}
                    </span>
                    {event.reason && <span className="prd-cell__meta">{event.reason}</span>}
                    {event.details?.billingFrom && <span className="prd-cell__meta">Precio nuevo cobrado desde el {formatDateOnly(event.details.billingFrom)}.</span>}
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="prd-detail__stack">
          <Card title="Cobro">
            {license.isTrial ? (
              <p className="prd-muted">
                Es una prueba: no tiene contrato ni cobros.{' '}
                {license.trialEndsOn && `Termina el ${formatDateOnly(license.trialEndsOn)}; después el producto pasa a solo lectura si no se suscribe.`}
              </p>
            ) : (
              <dl className="prd-facts prd-facts--one">
                <div>
                  <dt>Precio</dt>
                  <dd className="tabular-nums">
                    {priceText(license.price)}
                    {license.price && <span className="prd-cell__meta"> · {SERVICE_CYCLES[license.price.billingCycle].label}</span>}
                  </dd>
                </div>
                {license.contract && (
                  <div>
                    <dt>Contrato</dt>
                    <dd>
                      {can('contracts.read') ? (
                        <Link className="prd-link" to={`/contracts/${license.contract.id}`}>
                          {license.contract.code} · {license.contract.title}
                        </Link>
                      ) : (
                        `${license.contract.code} · ${license.contract.title}`
                      )}
                    </dd>
                  </div>
                )}
                {service && (
                  <div>
                    <dt>Servicio recurrente</dt>
                    <dd>
                      {service.name}
                      <span className="prd-cell__meta">
                        {' '}
                        · desde el {formatDateOnly(service.startDate)}
                        {service.endDate ? ` hasta el ${formatDateOnly(service.endDate)}` : ''}
                      </span>
                    </dd>
                  </div>
                )}
                <div>
                  <dt>Próximo cobro</dt>
                  <dd>{service?.nextBillingDate ? formatDateOnly(service.nextBillingDate) : 'Sin períodos por cobrar'}</dd>
                </div>
              </dl>
            )}
          </Card>

          <Card title="Vigencia">
            <dl className="prd-facts prd-facts--one">
              <div>
                <dt>Desde</dt>
                <dd>{formatDateOnly(license.startsOn)}</dd>
              </div>
              <div>
                <dt>Hasta</dt>
                <dd>{license.validUntil ? formatDateOnly(license.validUntil) : 'Sin fecha de fin (mientras se pague)'}</dd>
              </div>
              {license.graceUntil && (
                <div>
                  <dt>Gracia hasta</dt>
                  <dd className="prd-text--warning">{formatDateOnly(license.graceUntil)}</dd>
                </div>
              )}
              <div>
                <dt>Estado puesto</dt>
                <dd>{STATUS_SOURCES[license.statusSource]}</dd>
              </div>
              {license.notes && (
                <div>
                  <dt>Notas</dt>
                  <dd className="prd-text">{license.notes}</dd>
                </div>
              )}
            </dl>
          </Card>
        </div>
      </div>

      <AuditHistoryCard entityType="license" entityId={license.id} />

      {canManage && (
        <>
          <LicenseActionModal
            license={license}
            action={action}
            onClose={() => setAction(null)}
            onDone={() => {
              setAction(null);
              refresh();
            }}
          />
          <ChangePlanModal
            license={license}
            mode={planMode}
            product={lookupProduct}
            contracts={clientContracts}
            onClose={() => setPlanMode(null)}
            onDone={() => {
              setPlanMode(null);
              refresh();
            }}
          />
        </>
      )}
    </div>
  );
}
