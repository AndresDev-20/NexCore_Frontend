import { Link2, Pencil, Search, UserPlus, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { listEmployees } from '../../../api/employees.api';
import { Avatar } from '../../../components/Avatar/Avatar';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DataTable } from '../../../components/DataTable/DataTable';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { useAuth } from '../../../hooks/useAuth';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { EmployeeFormModal } from '../components/EmployeeFormModal';
import { EMPLOYMENT_TYPES, documentShortLabel, employmentLabel } from '../employee-labels';
import '../Team.css';
import { FilterBar } from '../../../components/FilterPanel/FilterPanel';

const PAGE_SIZE = 15;

/** Módulo Equipo: colaboradores de Nexoon, su vinculación y (con permiso) su costo. */
export function TeamPage() {
  const { can } = useAuth();
  const toast = useToast();
  const canManage = can('team.manage');
  const canSeeCosts = can('team.costs');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const [employmentType, setEmploymentType] = useState('');
  const [status, setStatus] = useState('active');
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [result, setResult] = useState({ rows: [], meta: null, loading: true });
  const [formState, setFormState] = useState(null);

  useEffect(() => {
    let active = true;
    const params = { page, limit: PAGE_SIZE, sort: 'fullName' };
    if (debouncedSearch) params.search = debouncedSearch;
    if (employmentType) params.employmentType = employmentType;
    if (status) params.status = status;

    listEmployees(params)
      .then(({ rows, meta }) => {
        if (active) setResult({ rows, meta, loading: false });
      })
      .catch((error) => {
        if (!active) return;
        setResult({ rows: [], meta: null, loading: false });
        toast.error(errorMessage(error), { title: 'No se pudo cargar el equipo' });
      });
    return () => {
      active = false;
    };
  }, [debouncedSearch, employmentType, status, page, refreshKey, toast]);

  const refresh = () => setRefreshKey((key) => key + 1);
  const changeFilter = (setter) => (event) => {
    setPage(1);
    setter(event.target.value);
  };

  const columns = [
    {
      key: 'fullName',
      header: 'Colaborador',
      render: (employee) => (
        <span className="employee-cell">
          <Avatar name={employee.fullName} size="sm" muted={employee.status !== 'active'} />
          <span className="employee-cell__text">
            <span className="employee-cell__name">{employee.fullName}</span>
            <span className="employee-cell__meta">
              {employee.position}
              {employee.documentNumber && ` · ${documentShortLabel(employee.documentType)} ${employee.documentNumber}`}
            </span>
          </span>
        </span>
      ),
    },
    {
      key: 'employmentType',
      header: 'Vinculación',
      render: (employee) => (
        <span className={`employee-type employee-type--${employee.employmentType}`}>
          {employmentLabel(employee.employmentType)}
        </span>
      ),
    },
    {
      key: 'hireDate',
      header: 'Ingreso',
      render: (employee) => (
        <span className="employee-cell__dates">
          {formatDateOnly(employee.hireDate)}
          {employee.endDate && <span className="employee-cell__meta">Retiro: {formatDateOnly(employee.endDate)}</span>}
        </span>
      ),
    },
    {
      key: 'user',
      header: 'Acceso a NexCore',
      render: (employee) =>
        employee.user ? (
          <span className="employee-cell__user" title={employee.user.fullName}>
            <Link2 aria-hidden="true" />@{employee.user.username}
            {employee.user.status !== 'active' && <Badge>Inactivo</Badge>}
          </span>
        ) : (
          <span className="employee-cell__none">Sin usuario</span>
        ),
    },
  ];

  if (canSeeCosts) {
    columns.push({
      key: 'hourlyCost',
      header: 'Costo / hora',
      align: 'right',
      render: (employee) =>
        employee.hourlyCost ? (
          <span className="employee-cell__money">{formatMoney(employee.hourlyCost, employee.costCurrency)}</span>
        ) : (
          <span className="employee-cell__none">Sin definir</span>
        ),
    });
  }

  columns.push({
    key: 'status',
    header: 'Estado',
    render: (employee) =>
      employee.status === 'active' ? <Badge tone="success" dot>Activo</Badge> : <Badge dot>Retirado</Badge>,
  });

  if (canManage) {
    columns.push({
      key: 'actions',
      header: '',
      align: 'right',
      render: (employee) => (
        <Button
          variant="ghost"
          size="sm"
          icon={Pencil}
          iconOnly
          title="Editar"
          aria-label={`Editar a ${employee.fullName}`}
          onClick={(event) => {
            event.stopPropagation();
            setFormState({ mode: 'edit', employee });
          }}
        />
      ),
    });
  }

  const hasFilters = Boolean(debouncedSearch || employmentType || status !== 'active');

  return (
    <div className="team-page">
      <header className="team-page__header">
        <div>
          <h2 className="team-page__title">Equipo</h2>
          <p className="team-page__subtitle">
            Colaboradores de Nexoon, su vinculación y el usuario con el que ingresan a NexCore.
          </p>
        </div>
        {canManage && (
          <Button icon={UserPlus} onClick={() => setFormState({ mode: 'create' })}>
            Nuevo colaborador
          </Button>
        )}
      </header>

      <Card flush className="team-page__card">
        <FilterBar className="team-filters" activeCount={[employmentType, status !== 'active'].filter(Boolean).length}>
          <Input
            icon={Search}
            placeholder="Buscar por nombre, cargo, documento o correo"
            value={search}
            onChange={(event) => {
              setPage(1);
              setSearch(event.target.value);
            }}
            aria-label="Buscar colaboradores"
          />
          <Select
            aria-label="Filtrar por vinculación"
            value={employmentType}
            onChange={changeFilter(setEmploymentType)}
            options={[{ value: '', label: 'Toda vinculación' }, ...EMPLOYMENT_TYPES]}
          />
          <Select
            aria-label="Filtrar por estado"
            value={status}
            onChange={changeFilter(setStatus)}
            options={[
              { value: 'active', label: 'Activos' },
              { value: 'inactive', label: 'Retirados' },
              { value: '', label: 'Todos' },
            ]}
          />
        </FilterBar>

        <DataTable
          caption="Colaboradores de Nexoon"
          columns={columns}
          rows={result.rows}
          loading={result.loading}
          skeletonRows={5}
          pagination={result.meta}
          onPageChange={setPage}
          onRowClick={canManage ? (employee) => setFormState({ mode: 'edit', employee }) : undefined}
          empty={{
            icon: Users,
            title: hasFilters ? 'No hay colaboradores con esos filtros' : 'Aún no hay colaboradores',
            description: hasFilters
              ? 'Cambia o limpia los filtros.'
              : canManage
                ? 'Registra a las personas que trabajan con Nexoon para asignarlas a proyectos y calcular el costo del trabajo.'
                : undefined,
          }}
        />
      </Card>

      {!canSeeCosts && (
        <p className="team-page__note">El costo por hora de cada colaborador solo lo ve quien tiene el permiso de costos del equipo.</p>
      )}

      <EmployeeFormModal
        state={formState}
        onClose={() => setFormState(null)}
        onSaved={() => {
          setFormState(null);
          refresh();
        }}
      />
    </div>
  );
}
