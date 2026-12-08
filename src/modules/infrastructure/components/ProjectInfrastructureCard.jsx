import { ArrowRight, Globe, Server } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listDomains, listInfrastructureServices, listServers } from '../../../api/infrastructure.api';
import { Badge } from '../../../components/Badge/Badge';
import { Card } from '../../../components/Card/Card';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { formatPercent } from '../../../utils/format';
import { EXPIRED_DOMAIN, DOMAIN_STATUSES, serviceType } from '../infrastructure-labels';
import '../Infrastructure.css';

/**
 * Infraestructura del proyecto (infrastructure.read): servidores que le
 * reparten costo hoy (con su porcentaje), sus dominios y servicios vigentes.
 */
export function ProjectInfrastructureCard({ projectId }) {
  const [state, setState] = useState({ projectId: null, data: null, error: false });

  useEffect(() => {
    let active = true;
    Promise.all([
      listServers({ projectId, limit: 50 }),
      listDomains({ projectId, limit: 50 }),
      listInfrastructureServices({ projectId, limit: 50 }),
    ])
      .then(([servers, domains, services]) => active && setState({ projectId, data: { servers: servers.rows, domains: domains.rows, services: services.rows }, error: false }))
      .catch(() => active && setState({ projectId, data: null, error: true }));
    return () => {
      active = false;
    };
  }, [projectId]);

  const loading = state.projectId !== projectId;
  const { data } = state;
  const empty = data && data.servers.length + data.domains.length + data.services.length === 0;

  return (
    <Card title="Infraestructura" subtitle="Servidores que le reparten costo hoy, dominios y servicios.">
      {loading ? (
        <Skeleton height="80px" />
      ) : state.error ? (
        <p className="infra-links__empty">No se pudo cargar la infraestructura del proyecto.</p>
      ) : empty ? (
        <p className="infra-links__empty">Ningún servidor, dominio ni servicio está asociado a este proyecto.</p>
      ) : (
        <ul className="infra-links">
          {data.servers.map((server) => {
            const share = server.allocation.projects.find((p) => p.projectId === projectId);
            return (
              <li key={server.id} className="infra-links__item">
                <Link className="infra-links__name" to={`/infrastructure/servers/${server.id}`}>
                  <Server aria-hidden="true" />
                  {server.name}
                </Link>
                {share && <Badge tone="primary">{formatPercent(share.allocationPct, 2)}</Badge>}
              </li>
            );
          })}
          {data.domains.map((domain) => {
            const badge = domain.isExpired ? EXPIRED_DOMAIN : DOMAIN_STATUSES[domain.status];
            return (
              <li key={domain.id} className="infra-links__item">
                <Link className="infra-links__name" to={`/infrastructure/domains?search=${encodeURIComponent(domain.name)}`}>
                  <Globe aria-hidden="true" />
                  {domain.name}
                </Link>
                <Badge tone={badge.tone}>{badge.label}</Badge>
              </li>
            );
          })}
          {data.services.map((service) => {
            const type = serviceType(service.type);
            const Icon = type.icon;
            return (
              <li key={service.id} className="infra-links__item">
                <Link className="infra-links__name" to={`/infrastructure/services?search=${encodeURIComponent(service.name)}`}>
                  <Icon aria-hidden="true" />
                  {service.name}
                </Link>
                <span className="infra-cell__meta">{type.label}</span>
              </li>
            );
          })}
        </ul>
      )}
      {!loading && !state.error && (
        <Link className="infra-card-link" to={`/infrastructure/servers?projectId=${projectId}`}>
          Ver en Infraestructura <ArrowRight aria-hidden="true" />
        </Link>
      )}
    </Card>
  );
}
