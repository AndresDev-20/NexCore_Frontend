import { Archive, ArchiveRestore, Mail, Pencil, Phone, Plus, Search, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { listVendors, setVendorArchived } from '../../../api/finance.api';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { DataTable } from '../../../components/DataTable/DataTable';
import { Input } from '../../../components/Form/Input';
import { Segmented } from '../../../components/Segmented/Segmented';
import { useAuth } from '../../../hooks/useAuth';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { useToast } from '../../../hooks/useToast';
import { countryName } from '../../../utils/countries';
import { errorMessage } from '../../../utils/errors';
import { VendorFormModal } from '../components/VendorFormModal';
import { VENDOR_STATUSES, taxIdText } from '../finance-labels';
import { useFinanceLookups } from '../hooks/useFinanceLookups';

const PAGE_SIZE = 15;

const VIEWS = [
  { value: 'active', label: 'Activos', params: { status: 'active' } },
  { value: 'inactive', label: 'Inactivos', params: { status: 'inactive' } },
  { value: 'all', label: 'Todos', params: {} },
  { value: 'archived', label: 'Archivados', params: { archived: 'true' } },
];

/** Proveedores: a quién le paga Nexoon. No se borran: se archivan. */
export function VendorsPage() {
  const { can } = useAuth();
  const toast = useToast();
  const { lookups } = useFinanceLookups();
  const canCreate = can('finance.create');
  const canUpdate = can('finance.update');

  const [view, setView] = useState('active');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [result, setResult] = useState({ rows: [], meta: null, loading: true });
  const [formState, setFormState] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);

  useEffect(() => {
    let active = true;
    const params = { page, limit: PAGE_SIZE, ...VIEWS.find((v) => v.value === view).params };
    if (debouncedSearch) params.search = debouncedSearch;
    listVendors(params)
      .then(({ rows, meta }) => active && setResult({ rows, meta, loading: false }))
      .catch((error) => {
        if (!active) return;
        setResult({ rows: [], meta: null, loading: false });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar los proveedores' });
      });
    return () => {
      active = false;
    };
  }, [view, debouncedSearch, page, refreshKey, toast]);

  const refresh = () => setRefreshKey((k) => k + 1);
  const stop = (event) => event.stopPropagation();

  const confirmArchive = async () => {
    const { vendor, archive } = archiveTarget;
    try {
      await setVendorArchived(vendor.id, archive);
      toast.success(archive ? `"${vendor.name}" se archivó.` : `"${vendor.name}" volvió a la lista.`);
      setArchiveTarget(null);
      refresh();
    } catch (error) {
      toast.error(errorMessage(error), { title: archive ? 'No se pudo archivar' : 'No se pudo desarchivar' });
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Proveedor',
      render: (vendor) => (
        <span className="finance-cell">
          <span className="finance-cell__main">{vendor.name}</span>
          {(vendor.tradeName || taxIdText(vendor)) && (
            <span className="finance-cell__meta">{[vendor.tradeName, taxIdText(vendor)].filter(Boolean).join(' · ')}</span>
          )}
        </span>
      ),
    },
    {
      key: 'category',
      header: 'Categoría habitual',
      render: (vendor) => vendor.defaultCategory?.name ?? <span className="finance-cell__none">—</span>,
    },
    {
      key: 'contact',
      header: 'Contacto',
      render: (vendor) =>
        vendor.email || vendor.phone ? (
          <span className="finance-cell__links">
            {vendor.phone && (
              <a href={`tel:${vendor.phone.replace(/\s/g, '')}`} onClick={stop} className="finance-cell__link">
                <Phone aria-hidden="true" />
                {vendor.phone}
              </a>
            )}
            {vendor.email && (
              <a href={`mailto:${vendor.email}`} onClick={stop} className="finance-cell__link" title={vendor.email}>
                <Mail aria-hidden="true" />
                <span className="finance-cell__ellipsis">{vendor.email}</span>
              </a>
            )}
          </span>
        ) : (
          <span className="finance-cell__none">Sin contacto</span>
        ),
    },
    {
      key: 'location',
      header: 'Ubicación',
      render: (vendor) => (
        <span className="finance-cell">
          <span>{vendor.city ?? <span className="finance-cell__none">—</span>}</span>
          {vendor.countryCode !== 'CO' && <span className="finance-cell__meta">{countryName(vendor.countryCode)}</span>}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Estado',
      render: (vendor) => (
        <span className="finance-cell__badges">
          <Badge tone={VENDOR_STATUSES[vendor.status].tone} dot>
            {VENDOR_STATUSES[vendor.status].label}
          </Badge>
          {vendor.isArchived && <Badge>Archivado</Badge>}
        </span>
      ),
    },
  ];

  if (canUpdate) {
    columns.push({
      key: 'actions',
      header: '',
      align: 'right',
      render: (vendor) => (
        <span className="finance-cell__actions">
          {!vendor.isArchived && (
            <Button
              variant="ghost"
              size="sm"
              icon={Pencil}
              iconOnly
              title="Editar"
              aria-label={`Editar ${vendor.name}`}
              onClick={(event) => {
                stop(event);
                setFormState({ mode: 'edit', vendor });
              }}
            />
          )}
          <Button
            variant="ghost"
            size="sm"
            icon={vendor.isArchived ? ArchiveRestore : Archive}
            iconOnly
            title={vendor.isArchived ? 'Desarchivar' : 'Archivar'}
            aria-label={`${vendor.isArchived ? 'Desarchivar' : 'Archivar'} ${vendor.name}`}
            onClick={(event) => {
              stop(event);
              setArchiveTarget({ vendor, archive: !vendor.isArchived });
            }}
          />
        </span>
      ),
    });
  }

  return (
    <>
      <div className="finance-toolbar">
        <div className="finance-toolbar__period">
          <Segmented
            label="Filtrar proveedores"
            options={VIEWS}
            value={view}
            onChange={(value) => {
              setPage(1);
              setView(value);
            }}
          />
        </div>
        {canCreate && (
          <Button icon={Plus} onClick={() => setFormState({ mode: 'create' })} disabled={!lookups}>
            Nuevo proveedor
          </Button>
        )}
      </div>

      <Card flush>
        <div className="finance-filters finance-filters--single">
          <Input
            icon={Search}
            placeholder="Buscar por nombre, identificación o correo"
            value={search}
            onChange={(event) => {
              setPage(1);
              setSearch(event.target.value);
            }}
            aria-label="Buscar proveedores"
          />
        </div>
        <DataTable
          caption="Proveedores"
          columns={columns}
          rows={result.rows}
          loading={result.loading}
          skeletonRows={6}
          pagination={result.meta}
          onPageChange={setPage}
          onRowClick={canUpdate ? (vendor) => !vendor.isArchived && setFormState({ mode: 'edit', vendor }) : undefined}
          empty={{
            icon: Truck,
            title: debouncedSearch ? 'No hay proveedores con esa búsqueda' : view === 'archived' ? 'No hay proveedores archivados' : 'Aún no hay proveedores',
            description: !debouncedSearch && view !== 'archived' && canCreate ? 'Registra a quién le paga Nexoon: hosting, licencias, freelancers.' : undefined,
          }}
        />
      </Card>

      <VendorFormModal
        state={formState}
        expenseCategories={lookups?.expenseCategories ?? []}
        onClose={() => setFormState(null)}
        onSaved={() => {
          setFormState(null);
          refresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={archiveTarget?.archive ? '¿Archivar el proveedor?' : '¿Desarchivar el proveedor?'}
        message={
          archiveTarget?.archive
            ? `"${archiveTarget.vendor.name}" dejará de aparecer para nuevas cuentas por pagar. Lo que ya tiene registrado se conserva y puede seguir recibiendo pagos.`
            : `"${archiveTarget?.vendor.name ?? ''}" volverá a la lista y se podrá usar de nuevo.`
        }
        confirmLabel={archiveTarget?.archive ? 'Archivar' : 'Desarchivar'}
        tone={archiveTarget?.archive ? 'danger' : 'primary'}
        onConfirm={confirmArchive}
        onClose={() => setArchiveTarget(null)}
      />
    </>
  );
}
