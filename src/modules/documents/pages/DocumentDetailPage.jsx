import { Archive, ArchiveRestore, ArrowLeft, Download, Eye, Pencil, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { archiveDocument, deleteDocument, downloadDocumentFile, getDocument, restoreDocument } from '../../../api/documents.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDateTime } from '../../../utils/format';
import { EditDocumentModal } from '../components/EditDocumentModal';
import { PreviewModal } from '../components/PreviewModal';
import { VersionModal } from '../components/VersionModal';
import { canPreview, categoryLabel, documentLinks, fileSize, hasConfirmedFinancialLink } from '../document-labels';
import { FileIcon } from '../components/FileIcon';
import { useDocumentLookups } from '../hooks/useDocumentLookups';

/** Detalle de un documento: datos, vínculos, versiones (descargar y ver) y acciones según permisos. */
export function DocumentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { can } = useAuth();
  const toast = useToast();
  const { lookups } = useDocumentLookups();
  const canUpload = can('documents.upload');
  const canDelete = can('documents.delete');

  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ doc: null, error: null });
  const [modal, setModal] = useState(null); // 'edit' | 'version' | 'archive' | 'delete'
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    getDocument(id)
      .then((doc) => active && setState({ doc, error: null }))
      .catch((error) => active && setState((s) => ({ ...s, error: errorMessage(error) })));
    return () => {
      active = false;
    };
  }, [id, version]);

  const refresh = () => setVersion((v) => v + 1);
  const { doc, error } = state;

  if (error && !doc) {
    return (
      <div className="dcm-detail">
        <BackLink />
        <Alert tone="danger" title="No se pudo abrir el documento">
          {error}
        </Alert>
      </div>
    );
  }
  if (!doc || doc.id !== id) {
    return (
      <div className="dcm-detail">
        <BackLink />
        <Skeleton height="160px" />
        <Skeleton height="220px" />
      </div>
    );
  }

  const links = documentLinks(doc);
  const financial = hasConfirmedFinancialLink(doc);

  const download = async (file) => {
    setBusy(true);
    try {
      await downloadDocumentFile(doc.id, file.originalName, file.version);
    } catch (err) {
      toast.error(errorMessage(err), { title: 'No se pudo descargar' });
    } finally {
      setBusy(false);
    }
  };

  const run = async (action, message) => {
    try {
      await action();
      toast.success(message);
      refresh();
    } catch (err) {
      toast.error(errorMessage(err), { title: 'No se pudo completar la acción' });
    } finally {
      setModal(null);
    }
  };

  const remove = async () => {
    try {
      await deleteDocument(doc.id);
      toast.success(`"${doc.title}" se eliminó definitivamente.`);
      navigate('/documents', { replace: true });
    } catch (err) {
      setModal(null);
      toast.error(errorMessage(err), { title: 'No se pudo eliminar' });
    }
  };

  return (
    <div className="dcm-detail">
      <BackLink />

      <Card className={`dcm-hero${doc.isArchived ? ' dcm-hero--archived' : ''}`}>
        <div className="dcm-hero__top">
          <span className="dcm-hero__icon" aria-hidden="true">
            <FileIcon extension={doc.current?.extension} />
          </span>
          <div className="dcm-hero__heading">
            <div className="dcm-hero__eyebrow">
              <Badge tone="primary">{categoryLabel(doc.category)}</Badge>
              {doc.isArchived && <Badge tone="warning">Archivado</Badge>}
              {financial && (
                <Badge tone="success">
                  <ShieldCheck size={12} aria-hidden="true" /> Soporte financiero
                </Badge>
              )}
            </div>
            <h3 className="dcm-hero__title">{doc.title}</h3>
            {doc.current && (
              <p className="dcm-hero__file">
                {doc.current.originalName} · {fileSize(doc.current.sizeBytes)} · versión {doc.current.version}
              </p>
            )}
          </div>
          <div className="dcm-hero__actions">
            {doc.current && canPreview(doc.current.mimeType) && (
              <Button variant="secondary" icon={Eye} onClick={() => setPreview({ documentId: doc.id, file: doc.current })}>
                Ver
              </Button>
            )}
            {doc.current && (
              <Button variant="secondary" icon={Download} loading={busy} onClick={() => download(doc.current)}>
                Descargar
              </Button>
            )}
            {canUpload && !doc.isArchived && (
              <>
                <Button variant="secondary" icon={Upload} onClick={() => setModal('version')} disabled={!lookups}>
                  Nueva versión
                </Button>
                <Button icon={Pencil} onClick={() => setModal('edit')} disabled={!lookups}>
                  Editar
                </Button>
              </>
            )}
          </div>
        </div>
        {doc.description && <p className="dcm-hero__description">{doc.description}</p>}
        <p className="dcm-hero__dates">
          Subido por {doc.createdBy?.fullName ?? '—'} el {formatDateTime(doc.createdAt)}
          {doc.isArchived && ` · archivado el ${formatDateTime(doc.archivedAt)}`}
        </p>
      </Card>

      <div className="dcm-detail__columns">
        <Card title="Versiones" subtitle={`${doc.versions.length} en total · la vigente es la más reciente`} flush>
          <ul className="dcm-versions">
            {doc.versions.map((v) => (
              <li key={v.id} className={`dcm-version${v.version === doc.current?.version ? ' dcm-version--current' : ''}`}>
                <span className="dcm-version__number tabular-nums">v{v.version}</span>
                <span className="dcm-version__text">
                  <span className="dcm-version__name">{v.originalName}</span>
                  <span className="dcm-version__meta">
                    {fileSize(v.sizeBytes)} · {v.uploadedBy?.fullName ?? '—'} · {formatDateTime(v.createdAt)}
                  </span>
                  {v.note && <span className="dcm-version__note">{v.note}</span>}
                </span>
                <span className="dcm-version__actions">
                  {canPreview(v.mimeType) && <Button variant="ghost" size="sm" iconOnly icon={Eye} aria-label={`Ver la versión ${v.version}`} title="Ver" onClick={() => setPreview({ documentId: doc.id, file: v })} />}
                  <Button variant="ghost" size="sm" iconOnly icon={Download} aria-label={`Descargar la versión ${v.version}`} title="Descargar" onClick={() => download(v)} />
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <div className="dcm-detail__stack">
          <Card title="Vinculado a">
            {links.length ? (
              <dl className="dcm-links">
                {links.map((l) => (
                  <div key={l.key}>
                    <dt>{l.label}</dt>
                    <dd>
                      <Link to={l.to}>{l.text}</Link>
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="dcm-cell__none">Documento general: lo ve quien tiene acceso a Documentos.</p>
            )}
          </Card>

          {canDelete && (
            <Card title="Archivo y eliminación">
              <div className="dcm-danger">
                {doc.isArchived ? (
                  <>
                    <p>El documento está archivado: no recibe versiones ni cambios.</p>
                    <div className="dcm-danger__actions">
                      <Button variant="secondary" icon={ArchiveRestore} onClick={() => run(() => restoreDocument(doc.id), 'El documento se restauró.')}>
                        Restaurar
                      </Button>
                      {!financial && (
                        <Button variant="danger" icon={Trash2} onClick={() => setModal('delete')}>
                          Eliminar definitivamente
                        </Button>
                      )}
                    </div>
                    {financial && <p className="dcm-danger__note">Respalda un movimiento financiero confirmado: se conserva archivado, no se elimina.</p>}
                  </>
                ) : (
                  <>
                    <p>Archivar lo saca de la lista sin borrarlo. Solo un documento archivado se puede eliminar definitivamente.</p>
                    <div className="dcm-danger__actions">
                      <Button variant="secondary" icon={Archive} onClick={() => setModal('archive')}>
                        Archivar
                      </Button>
                    </div>
                  </>
                )}
              </div>
            </Card>
          )}
        </div>
      </div>

      <EditDocumentModal
        document={modal === 'edit' ? doc : null}
        lookups={lookups}
        onClose={() => setModal(null)}
        onSaved={() => {
          setModal(null);
          refresh();
        }}
      />
      <VersionModal
        document={modal === 'version' ? doc : null}
        lookups={lookups}
        onClose={() => setModal(null)}
        onSaved={() => {
          setModal(null);
          refresh();
        }}
      />
      <PreviewModal state={preview} onClose={() => setPreview(null)} />
      <ConfirmDialog
        open={modal === 'archive'}
        title="Archivar documento"
        message={`"${doc.title}" saldrá de la lista de activos. Podrás restaurarlo cuando quieras.`}
        confirmLabel="Archivar"
        onConfirm={() => run(() => archiveDocument(doc.id), 'El documento se archivó.')}
        onClose={() => setModal(null)}
      />
      <ConfirmDialog
        open={modal === 'delete'}
        title="Eliminar definitivamente"
        message={`Se borrarán "${doc.title}" y sus ${doc.versions.length} versión(es), con sus archivos. No se puede deshacer.`}
        confirmLabel="Eliminar"
        tone="danger"
        onConfirm={remove}
        onClose={() => setModal(null)}
      />
    </div>
  );
}

function BackLink() {
  return (
    <Link to="/documents" className="dcm-detail__back">
      <ArrowLeft aria-hidden="true" /> Documentos
    </Link>
  );
}
