import {
  Archive, ArchiveRestore, ArrowLeft, ArrowRightLeft, Building2, CalendarDays, Clock, Flag, FolderKanban, GitBranch,
  Globe, Pencil, Rocket, Sparkles, UserRound, Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { archiveProject, getProject, unarchiveProject } from '../../../api/projects.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { ProjectFormModal } from '../components/ProjectFormModal';
import { ProjectMilestones } from '../components/ProjectMilestones';
import { ProjectPriority, ProjectStatus, TechTags } from '../components/ProjectBits';
import { ProjectStatusModal } from '../components/ProjectStatusModal';
import { ProjectStatusTimeline } from '../components/ProjectStatusTimeline';
import { ProjectTeam } from '../components/ProjectTeam';
import { ProjectVersions } from '../components/ProjectVersions';
import { ACTIVE_STATUSES, categoryLabel, isDeliveryLate } from '../project-labels';
import '../Projects.css';
import '../ProjectDetail.css';
import { ProjectFinanceCard } from '../../finance/components/ProjectFinanceCard';
import { ProjectInfrastructureCard } from '../../infrastructure/components/ProjectInfrastructureCard';
import { RelatedContractsCard } from '../../contracts/components/RelatedContractsCard';
import { ProjectProductsCard } from '../../products/components/ProjectProductsCard';
import { ProjectTasksCard } from '../../tasks/components/ProjectTasksCard';
import { RelatedDocumentsCard } from '../../documents/components/RelatedDocumentsCard';
import { ReportLinks } from '../../reports/components/ReportLinks';
import { AuditHistoryCard } from '../../settings/components/audit/AuditHistoryCard';
import { ProjectSalesCard } from '../components/ProjectSalesCard';
import { SaleDetailModal } from '../components/SaleDetailModal';
import { SellProjectModal } from '../components/SellProjectModal';

const DAY = 86_400_000;

/** % del tiempo transcurrido entre el inicio y la entrega estimada (0–100), o null. */
function timeProgress(project, today) {
  if (!project.startDate || !project.estimatedDeliveryDate) return null;
  const start = Date.parse(project.startDate);
  const end = Date.parse(project.estimatedDeliveryDate);
  const now = Date.parse(today);
  const total = Math.max(end - start, DAY);
  return {
    percent: Math.min(100, Math.max(0, Math.round(((now - start) / total) * 100))),
    daysLeft: Math.round((end - now) / DAY),
  };
}

/** Ficha del proyecto: datos, equipo, entregas, versiones e historial de estados. */
export function ProjectDetailPage() {
  const { id } = useParams();
  const { user: me, can } = useAuth();
  const toast = useToast();
  const today = todayIn(me.company?.timezone);

  const [state, setState] = useState({ project: null, loading: true, error: null });
  const [refreshKey, setRefreshKey] = useState(0);
  const [editing, setEditing] = useState(false);
  const [changingStatus, setChangingStatus] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  // Fase 32: vender el proyecto y ver cada venta.
  const [selling, setSelling] = useState(false);
  const [saleId, setSaleId] = useState(null);

  const load = useCallback(
    () =>
      getProject(id)
        .then((project) => setState({ project, loading: false, error: null }))
        .catch((error) => setState({ project: null, loading: false, error })),
    [id]
  );

  useEffect(() => {
    load();
  }, [load]);

  const refreshAll = () => {
    load();
    setRefreshKey((key) => key + 1);
  };

  const { project, loading, error } = state;

  if (loading) {
    return (
      <div className="project-detail">
        <Skeleton height="200px" radius="14px" />
        <div className="project-detail__grid">
          <Skeleton height="360px" radius="14px" />
          <Skeleton height="360px" radius="14px" />
        </div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <Card>
        <EmptyState
          icon={FolderKanban}
          title={error?.status === 404 ? 'Proyecto no encontrado' : 'No pudimos cargar el proyecto'}
          description={error?.status === 404 ? 'Puede que no exista o que no participes en él.' : errorMessage(error)}
          action={
            <Link to="/projects" className="project-detail__back">
              <ArrowLeft aria-hidden="true" /> Volver a proyectos
            </Link>
          }
        />
      </Card>
    );
  }

  const archived = project.isArchived;
  const canUpdate = can('projects.update') && !archived;
  const canArchive = can('projects.delete');
  const archiveBlocked = !archived && ACTIVE_STATUSES.includes(project.status);
  const late = isDeliveryLate(project, today);
  const progress = timeProgress(project, today);

  const confirmArchive = async () => {
    try {
      await (archived ? unarchiveProject(project.id) : archiveProject(project.id));
      toast.success(archived ? `${project.code} se desarchivó.` : `${project.code} se archivó.`);
      setArchiveOpen(false);
      refreshAll();
    } catch (err) {
      setArchiveOpen(false);
      toast.error(errorMessage(err), { title: archived ? 'No se pudo desarchivar' : 'No se pudo archivar' });
    }
  };

  return (
    <div className="project-detail">
      <Link to="/projects" className="project-detail__back">
        <ArrowLeft aria-hidden="true" /> Proyectos
      </Link>

      <Card className={`project-hero project-status--${project.status}`}>
        <div className="project-hero__top">
          <div className="project-hero__heading">
            <p className="project-hero__eyebrow">
              <span className="project-cell__code">{project.code}</span>
              <span>{categoryLabel(project.category)}</span>
              <ProjectPriority priority={project.priority} />
            </p>
            <h3 className="project-hero__name">{project.name}</h3>
            <p className="project-hero__sub">
              <ProjectStatus status={project.status} />
              {project.clients?.length ? (
                project.clients.length === 1 ? (
                  <Link to={`/clients/${project.clients[0].id}`} className="project-hero__client">
                    <Building2 aria-hidden="true" />
                    {project.clients[0].name}
                  </Link>
                ) : (
                  <a href="#ventas" className="project-hero__client">
                    <Building2 aria-hidden="true" />
                    {project.clients.length} clientes
                  </a>
                )
              ) : (
                <span className="project-cell__own">
                  <Sparkles aria-hidden="true" /> Sin ventas aún
                </span>
              )}
            </p>
          </div>
          <div className="project-hero__actions">
            {canUpdate && (
              <>
                <Button size="sm" icon={ArrowRightLeft} onClick={() => setChangingStatus(true)}>
                  Cambiar estado
                </Button>
                <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
                  Editar
                </Button>
              </>
            )}
            {canArchive && (
              <Button
                size="sm"
                variant="ghost"
                icon={archived ? ArchiveRestore : Archive}
                disabled={archiveBlocked}
                title={archiveBlocked ? 'Está en curso: finalízalo, suspéndelo o cancélalo antes de archivarlo' : undefined}
                onClick={() => setArchiveOpen(true)}
              >
                {archived ? 'Desarchivar' : 'Archivar'}
              </Button>
            )}
          </div>
        </div>

        {archived && (
          <Alert tone="info" title="Proyecto archivado">
            Se conserva toda su información, pero no se modifica. Desarchívalo para volver a trabajar en él.
          </Alert>
        )}

        <dl className="project-hero__facts">
          <div>
            <dt>Responsable</dt>
            <dd>
              <UserRound aria-hidden="true" />
              {project.manager?.fullName ?? 'Sin asignar'}
            </dd>
          </div>
          <div>
            <dt>Versión en producción</dt>
            <dd>
              <Rocket aria-hidden="true" />
              {project.currentVersion ? `${project.currentVersion.version} · ${formatDateOnly(project.currentVersion.releasedAt)}` : 'Ninguna aún'}
            </dd>
          </div>
          <div>
            <dt>Próxima entrega</dt>
            <dd className={project.nextMilestone && project.nextMilestone.dueDate < today ? 'project-hero__late' : undefined}>
              <Flag aria-hidden="true" />
              {project.nextMilestone ? `${project.nextMilestone.title} · ${formatDateOnly(project.nextMilestone.dueDate)}` : 'Sin entregas pendientes'}
            </dd>
          </div>
          <div>
            <dt>{project.actualDeliveryDate ? 'Entregado' : 'Entrega estimada'}</dt>
            <dd className={late ? 'project-hero__late' : undefined}>
              <CalendarDays aria-hidden="true" />
              {formatDateOnly(project.actualDeliveryDate ?? project.estimatedDeliveryDate)}
              {late && ' (atrasada)'}
            </dd>
          </div>
          {can('projects.financial') && (
            <div>
              <dt>Precio de lista</dt>
              <dd>
                <Wallet aria-hidden="true" />
                {project.developmentPrice ? formatMoney(project.developmentPrice, project.currencyCode) : 'Sin definir'}
              </dd>
            </div>
          )}
        </dl>

        {progress && !project.actualDeliveryDate && (
          <div className={`project-progress${late ? ' project-progress--late' : ''}`}>
            <div className="project-progress__labels">
              <span>Inicio {formatDateOnly(project.startDate)}</span>
              <span>
                <Clock aria-hidden="true" />
                {progress.daysLeft >= 0 ? `Faltan ${progress.daysLeft} días` : `${-progress.daysLeft} días después de lo estimado`}
              </span>
              <span>Entrega {formatDateOnly(project.estimatedDeliveryDate)}</span>
            </div>
            <div className="project-progress__track" role="progressbar" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Tiempo transcurrido">
              <span className="project-progress__bar" style={{ '--progress': `${progress.percent}%` }} />
            </div>
          </div>
        )}
      </Card>

      <div className="project-detail__grid">
        <div className="project-detail__main">
          <Card title="Resumen">
            <div className="project-summary-card">
              {project.description ? <p className="project-summary-card__description">{project.description}</p> : <p className="project-cell__none">Sin descripción.</p>}
              {project.technologies.length > 0 && <TechTags technologies={project.technologies} max={20} />}
              <div className="project-summary-card__links">
                {project.repositoryUrl && (
                  <a href={project.repositoryUrl} target="_blank" rel="noopener noreferrer">
                    <GitBranch aria-hidden="true" /> {project.repositoryUrl.replace(/^https?:\/\//, '')}
                  </a>
                )}
                {project.productionUrl && (
                  <a href={project.productionUrl} target="_blank" rel="noopener noreferrer">
                    <Globe aria-hidden="true" /> {project.productionUrl.replace(/^https?:\/\//, '')}
                  </a>
                )}
              </div>
            </div>
          </Card>
          {can('projects.financial') && (
            <ProjectSalesCard
              project={project}
              canSell={can('projects.sell') && !archived}
              refreshKey={refreshKey}
              onSell={() => setSelling(true)}
              onOpen={(sale) => setSaleId(sale.id)}
            />
          )}
          <ProjectMilestones project={project} canEdit={canUpdate} refreshKey={refreshKey} onChanged={refreshAll} />
          <ProjectVersions project={project} canEdit={canUpdate} refreshKey={refreshKey} onChanged={refreshAll} />
        </div>
        <div className="project-detail__side">
          <ProjectTeam project={project} canEdit={canUpdate} refreshKey={refreshKey} onChanged={refreshAll} />
          {can('tasks.read') && <ProjectTasksCard projectId={project.id} today={today} refreshKey={refreshKey} />}
          {can('documents.read') && (
            <RelatedDocumentsCard link={{ field: 'projectId', id: project.id, label: `${project.code} · ${project.name}` }} emptyText="Aún no hay documentos de este proyecto." />
          )}
          {can('finance.read') ? (
            <ProjectFinanceCard projectId={project.id} refreshKey={refreshKey} />
          ) : (
            <Card title="Costos y rentabilidad" className="project-upcoming">
              <p>
                La rentabilidad del proyecto (lo facturado frente a sus costos directos, su parte de los servidores y el costo de las horas del
                equipo) la ven quienes tienen permiso de <strong>Finanzas</strong>.
              </p>
            </Card>
          )}
          <ReportLinks
            variant="card"
            title="Reportes del proyecto"
            links={[
              { key: 'project-profitability', label: 'Rentabilidad en el tiempo', params: { projectId: project.id } },
              { key: 'income', label: 'Facturado y recibido por mes', params: { projectId: project.id } },
              { key: 'expenses', label: 'Costos directos por mes', params: { projectId: project.id } },
              { key: 'productivity', label: 'Horas del equipo', params: { projectId: project.id } },
            ]}
          />
          {can('contracts.read') && <RelatedContractsCard filter={{ projectId: project.id }} refreshKey={refreshKey} />}
          {can('products.read') && <ProjectProductsCard projectId={project.id} canReadLicenses={can('licenses.read')} />}
          {can('infrastructure.read') && <ProjectInfrastructureCard projectId={project.id} />}
          <ProjectStatusTimeline project={project} refreshKey={refreshKey} />
          <AuditHistoryCard entityType="project" entityId={project.id} />
        </div>
      </div>

      <ProjectFormModal
        state={editing ? { mode: 'edit', project } : null}
        onClose={() => setEditing(false)}
        onSaved={() => {
          setEditing(false);
          refreshAll();
        }}
      />
      <ProjectStatusModal
        project={changingStatus ? project : null}
        onClose={() => setChangingStatus(false)}
        onSaved={() => {
          setChangingStatus(false);
          refreshAll();
        }}
      />
      <ConfirmDialog
        open={archiveOpen}
        title={archived ? '¿Desarchivar el proyecto?' : '¿Archivar el proyecto?'}
        message={
          archived
            ? `${project.code} volverá a la lista y se podrá modificar.`
            : `${project.code} dejará de aparecer en la lista y no se podrá modificar. No se borra nada: puedes desarchivarlo cuando quieras.`
        }
        confirmLabel={archived ? 'Desarchivar' : 'Archivar'}
        tone={archived ? 'primary' : 'danger'}
        onConfirm={confirmArchive}
        onClose={() => setArchiveOpen(false)}
      />
      <SellProjectModal
        project={project}
        open={selling}
        onClose={() => setSelling(false)}
        onSaved={(sale) => {
          setSelling(false);
          toast.success(`${sale.code}: ${sale.client?.name}${sale.isGift ? ' (regalo)' : ''}. ${sale.payments.installments ? `${sale.payments.installments} cuota${sale.payments.installments === 1 ? '' : 's'} por cobrar.` : ''}`, { title: 'Venta registrada' });
          refreshAll();
          setSaleId(sale.id);
        }}
      />
      <SaleDetailModal saleId={saleId} onClose={() => setSaleId(null)} onChanged={refreshAll} />
    </div>
  );
}
