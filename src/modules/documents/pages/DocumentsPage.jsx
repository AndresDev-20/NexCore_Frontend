import { FolderOpen, Search, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { listDocuments } from '../../../api/documents.api';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DataTable } from '../../../components/DataTable/DataTable';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Segmented } from '../../../components/Segmented/Segmented';
import { useAuth } from '../../../hooks/useAuth';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDate } from '../../../utils/format';
import { UploadDocumentModal } from '../components/UploadDocumentModal';
import { categoryLabel, categoryOptions, documentLinks, fileSize } from '../document-labels';
import { FileIcon } from '../components/FileIcon';
import { useDocumentLookups } from '../hooks/useDocumentLookups';
import { FilterBar } from '../../../components/FilterPanel/FilterPanel';

const PAGE_SIZE = 20;
/** Vínculos que llegan por la dirección desde una ficha (sin selector propio en la lista). */
const LINK_PARAMS = { contractId: 'el contrato', taskId: 'la tarea', receivableId: 'la cuenta por cobrar', payableId: 'la cuenta por pagar', paymentId: 'el pago' };
const VIEWS = [
  { value: 'active', label: 'Activos' },
  { value: 'archived', label: 'Archivados' },
  { value: 'all', label: 'Todos' },
];

/** Documentos visibles para el usuario: estado, búsqueda, categoría y vínculo (cliente o proyecto). */
export function DocumentsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { can } = useAuth();
  const toast = useToast();
  const { lookups } = useDocumentLookups();
  const canUpload = can('documents.upload');

  const [view, setView] = useState('active');
  const [filters, setFilters] = useState(() => ({ category: '', clientId: searchParams.get('clientId') ?? '', projectId: searchParams.get('projectId') ?? '' }));
  const [linkFilter, setLinkFilter] = useState(() => {
    const field = Object.keys(LINK_PARAMS).find((f) => searchParams.get(f));
    return field ? { field, id: searchParams.get(field) } : null;
  });
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState({ rows: [], meta: null, loading: true });
  const [uploading, setUploading] = useState(null);

  useEffect(() => {
    let active = true;
    const params = { page, limit: PAGE_SIZE, status: view };
    Object.entries(filters).forEach(([k, v]) => v && (params[k] = v));
    if (linkFilter) params[linkFilter.field] = linkFilter.id;
    if (debouncedSearch) params.search = debouncedSearch;
    listDocuments(params)
      .then(({ rows, meta }) => active && setResult({ rows, meta, loading: false }))
      .catch((error) => {
        if (!active) return;
        setResult({ rows: [], meta: null, loading: false });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar los documentos' });
      });
    return () => {
      active = false;
    };
  }, [view, filters, linkFilter, debouncedSearch, page, version, toast]);

  const setFilter = (key) => (event) => {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: event.target.value }));
  };
  const hasFilters = Boolean(debouncedSearch || linkFilter || Object.values(filters).some(Boolean));

  const columns = [
    {
      key: 'title',
      header: 'Documento',
      render: (d) => {
        return (
          <span className="dcm-cell dcm-cell--doc">
            <FileIcon extension={d.current?.extension} className="dcm-cell__icon" />
            <span className="dcm-cell__text">
              <span className="dcm-cell__main">{d.title}</span>
              <span className="dcm-cell__meta">{d.current ? `${d.current.originalName} · ${fileSize(d.current.sizeBytes)}` : 'Sin archivo'}</span>
            </span>
          </span>
        );
      },
    },
    { key: 'category', header: 'Categoría', render: (d) => categoryLabel(d.category) },
    {
      key: 'links',
      header: 'Vinculado a',
      render: (d) => {
        const links = documentLinks(d);
        return links.length ? (
          <span className="dcm-chips">
            {links.slice(0, 2).map((l) => (
              <span key={l.key} className="dcm-chip" title={`${l.label}: ${l.text}`}>
                {l.text}
              </span>
            ))}
            {links.length > 2 && <span className="dcm-chip dcm-chip--more">+{links.length - 2}</span>}
          </span>
        ) : (
          <span className="dcm-cell__none">General</span>
        );
      },
    },
    {
      key: 'version',
      header: 'Versión',
      align: 'right',
      render: (d) => (
        <span className="dcm-cell dcm-cell--end">
          <span className="tabular-nums">v{d.current?.version ?? 0}</span>
          {d.versionCount > 1 && <span className="dcm-cell__meta">{d.versionCount} versiones</span>}
        </span>
      ),
    },
    {
      key: 'updatedAt',
      header: 'Actualizado',
      render: (d) => (
        <span className="dcm-cell">
          <span>{formatDate(d.current?.createdAt ?? d.createdAt)}</span>
          {d.isArchived && <Badge tone="warning">Archivado</Badge>}
        </span>
      ),
    },
  ];

  const clientOptions = (lookups?.clients ?? []).map((c) => ({ value: c.id, label: c.name }));
  const projectOptions = (lookups?.projects ?? []).map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }));

  return (
    <>
      <div className="dcm-toolbar">
        <div className="dcm-toolbar__views">
          <Segmented
            label="Estado de los documentos"
            options={VIEWS}
            value={view}
            onChange={(value) => {
              setPage(1);
              setView(value);
            }}
          />
        </div>
        {canUpload && (
          <Button icon={Upload} onClick={() => setUploading({})} disabled={!lookups}>
            Subir documento
          </Button>
        )}
      </div>

      {linkFilter && (
        <p className="dcm-note">
          Mostrando los documentos de {LINK_PARAMS[linkFilter.field]}.
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setPage(1);
              setLinkFilter(null);
            }}
          >
            Quitar filtro
          </Button>
        </p>
      )}

      <Card flush>
        <FilterBar className={`dcm-filters${clientOptions.length ? '' : ' dcm-filters--no-client'}`} activeCount={[filters.category, filters.clientId, filters.projectId].filter(Boolean).length}>
          <Input
            icon={Search}
            placeholder="Buscar por título o nombre del archivo"
            value={search}
            onChange={(event) => {
              setPage(1);
              setSearch(event.target.value);
            }}
            aria-label="Buscar documentos"
          />
          <Select aria-label="Categoría" options={[{ value: '', label: 'Todas las categorías' }, ...categoryOptions]} value={filters.category} onChange={setFilter('category')} />
          {clientOptions.length > 0 && <Select aria-label="Cliente" options={[{ value: '', label: 'Todos los clientes' }, ...clientOptions]} value={filters.clientId} onChange={setFilter('clientId')} />}
          <Select aria-label="Proyecto" options={[{ value: '', label: 'Todos los proyectos' }, ...projectOptions]} value={filters.projectId} onChange={setFilter('projectId')} />
        </FilterBar>
        <DataTable
          caption="Documentos"
          columns={columns}
          rows={result.rows}
          loading={result.loading}
          skeletonRows={6}
          pagination={result.meta}
          onPageChange={setPage}
          onRowClick={(d) => navigate(`/documents/${d.id}`)}
          empty={{
            icon: FolderOpen,
            title: hasFilters ? 'No hay documentos con esos filtros' : view === 'archived' ? 'No hay documentos archivados' : 'Aún no hay documentos',
            description: !hasFilters && view === 'active' && canUpload ? 'Sube contratos, cotizaciones, actas o manuales. Solo los ve quien tiene acceso a lo que vinculas.' : undefined,
          }}
        />
      </Card>

      <UploadDocumentModal
        state={uploading}
        lookups={lookups}
        onClose={() => setUploading(null)}
        onSaved={(doc) => {
          setUploading(null);
          setVersion((v) => v + 1);
          navigate(`/documents/${doc.id}`);
        }}
      />
    </>
  );
}
