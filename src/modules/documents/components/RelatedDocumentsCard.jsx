import { ArrowRight, Download, FolderOpen, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { downloadDocumentFile, listDocuments } from '../../../api/documents.api';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDate } from '../../../utils/format';
import { categoryLabel } from '../document-labels';
import { useDocumentLookups } from '../hooks/useDocumentLookups';
import { FileIcon } from './FileIcon';
import { UploadDocumentModal } from './UploadDocumentModal';
import '../Documents.css';

const SHOWN = 5;

/**
 * Documentos de un registro (cliente, proyecto, contrato, tarea, cuenta o
 * pago) en su ficha. Muestra los más recientes, descarga directa y, con
 * documents.upload, "Subir" ya vinculado. Solo lo ve quien tiene documents.read.
 * link: { field: 'clientId' | 'projectId' | …, id, label }
 */
export function RelatedDocumentsCard({ link, title = 'Documentos', category, emptyText = 'Aún no hay documentos.', canUploadHere = true }) {
  const { can } = useAuth();
  const toast = useToast();
  const canUpload = can('documents.upload') && canUploadHere;
  const { lookups } = useDocumentLookups();
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ key: null, rows: [], total: 0 });
  const [uploading, setUploading] = useState(null);
  const key = `${link.field}:${link.id}:${version}`;

  useEffect(() => {
    let active = true;
    listDocuments({ [link.field]: link.id, limit: SHOWN })
      .then(({ rows, meta }) => active && setState({ key, rows, total: meta?.total ?? rows.length }))
      .catch(() => active && setState({ key, rows: [], total: 0 }));
    return () => {
      active = false;
    };
  }, [link.field, link.id, key]);

  const loading = state.key !== key;

  const download = async (doc) => {
    try {
      await downloadDocumentFile(doc.id, doc.current.originalName);
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo descargar' });
    }
  };

  return (
    <Card
      title={title}
      subtitle={loading ? undefined : state.total ? `${state.total} en total` : undefined}
      actions={
        canUpload ? (
          <Button size="sm" variant="secondary" icon={Upload} onClick={() => setUploading({ fixed: { field: link.field, id: link.id, label: link.label }, category })} disabled={!lookups}>
            Subir
          </Button>
        ) : undefined
      }
    >
      {loading ? (
        <Skeleton height="72px" radius="10px" />
      ) : state.rows.length === 0 ? (
        <p className="dcm-related__empty">
          <FolderOpen aria-hidden="true" /> {emptyText}
        </p>
      ) : (
        <ul className="dcm-related">
          {state.rows.map((d) => (
            <li key={d.id} className="dcm-related__item">
              <FileIcon extension={d.current?.extension} className="dcm-related__icon" />
              <Link to={`/documents/${d.id}`} className="dcm-related__text">
                <span className="dcm-related__title">{d.title}</span>
                <span className="dcm-related__meta">
                  {categoryLabel(d.category)} · v{d.current?.version ?? 0} · {formatDate(d.current?.createdAt ?? d.createdAt)}
                </span>
              </Link>
              {d.current && <Button variant="ghost" size="sm" iconOnly icon={Download} aria-label={`Descargar ${d.title}`} title="Descargar" onClick={() => download(d)} />}
            </li>
          ))}
        </ul>
      )}
      {state.total > SHOWN && (
        <Link to={`/documents?${link.field}=${link.id}`} className="dcm-related__all">
          Ver los {state.total} documentos <ArrowRight aria-hidden="true" />
        </Link>
      )}

      <UploadDocumentModal
        state={uploading}
        lookups={lookups}
        onClose={() => setUploading(null)}
        onSaved={() => {
          setUploading(null);
          setVersion((v) => v + 1);
        }}
      />
    </Card>
  );
}
