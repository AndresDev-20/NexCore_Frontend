import { FileClock, FilterX } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { getReportLookups } from '../../../api/reports.api';
import { listAuditLogs } from '../../../api/audit.api';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Pagination } from '../../../components/DataTable/Pagination';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Segmented } from '../../../components/Segmented/Segmented';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { AuditEntry } from '../components/audit/AuditEntry';
import { AUDIT_MODULES } from '../components/audit/audit-labels';
import { ReportLinks } from '../../reports/components/ReportLinks';
import '../components/audit/Audit.css';
import './SettingsLayout.css';

const PAGE_SIZE = 20;
const EMPTY_FILTERS = { category: '', module: '', userId: '', from: '', to: '' };

const CATEGORY_OPTIONS = [
  { value: '', label: 'Todo' },
  { value: 'security', label: 'Seguridad' },
  { value: 'data', label: 'Cambios de datos' },
];

const MODULE_OPTIONS = [{ value: '', label: 'Todos los módulos' }, ...AUDIT_MODULES.map((m) => ({ value: m.value, label: m.label }))];

/** Pestaña Auditoría: quién cambió qué y cuándo. Solo lectura. */
export function AuditPage() {
  const { user, can } = useAuth();
  const toast = useToast();
  const timeZone = user.company.timezone;
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ rows: [], meta: null, loading: true });
  const [users, setUsers] = useState([]);
  const canListUsers = can(['reports.read', 'reports.financial']);

  // Usuarios para filtrar: los de /lookups/reports (con audit.read vienen todos los de la empresa).
  useEffect(() => {
    if (!canListUsers) return undefined;
    let active = true;
    getReportLookups()
      .then((data) => active && setUsers(data.users ?? []))
      .catch(() => active && setUsers([]));
    return () => {
      active = false;
    };
  }, [canListUsers]);

  useEffect(() => {
    let active = true;
    const params = { page, limit: PAGE_SIZE };
    if (filters.category) params.category = filters.category;
    if (filters.module) params.entityTypes = AUDIT_MODULES.find((m) => m.value === filters.module).types.join(',');
    if (filters.userId) params.userId = filters.userId;
    // Días: el servidor los toma completos en la zona horaria de la empresa.
    if (filters.from) params.from = filters.from;
    if (filters.to) params.to = filters.to;

    listAuditLogs(params)
      .then(({ rows, meta }) => {
        if (active) setResult({ rows, meta, loading: false });
      })
      .catch((error) => {
        if (!active) return;
        setResult({ rows: [], meta: null, loading: false });
        toast.error(errorMessage(error), { title: 'No se pudo cargar la auditoría' });
      });
    return () => {
      active = false;
    };
  }, [filters, page, toast]);

  // Agrupar por día en la zona horaria de la empresa.
  const days = useMemo(() => {
    const keyFormat = new Intl.DateTimeFormat('en-CA', { timeZone });
    const labelFormat = new Intl.DateTimeFormat('es-CO', {
      timeZone,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const groups = new Map();
    for (const log of result.rows) {
      const date = new Date(log.createdAt);
      const key = keyFormat.format(date);
      if (!groups.has(key)) groups.set(key, { key, label: labelFormat.format(date), logs: [] });
      groups.get(key).logs.push(log);
    }
    return [...groups.values()];
  }, [result.rows, timeZone]);

  const update = (changes) => {
    setResult((prev) => ({ ...prev, loading: true }));
    if ('page' in changes) {
      setPage(changes.page);
    } else {
      setPage(1);
      setFilters((prev) => ({ ...prev, ...changes }));
    }
  };

  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <Card
      title="Registro de auditoría"
      subtitle="Cada cambio en los datos y cada evento de seguridad (inicios de sesión, intentos fallidos, bloqueos, contraseñas) queda registrado con su autor, fecha e IP. No se puede editar ni borrar."
      flush
    >
      <div className="audit-filters__top">
        <Segmented label="Tipo de evento" options={CATEGORY_OPTIONS} value={filters.category} onChange={(value) => update({ category: value })} />
        <ReportLinks links={[{ key: 'audit-log', label: 'Reporte de auditoría' }]} />
      </div>
      <div className="audit-filters">
        <Select label="Módulo" value={filters.module} options={MODULE_OPTIONS} onChange={(event) => update({ module: event.target.value })} />
        {users.length > 0 && (
          <Select
            label="Usuario"
            value={filters.userId}
            options={[{ value: '', label: 'Todos los usuarios' }, ...users.map((u) => ({ value: u.id, label: u.isActive ? u.fullName : `${u.fullName} (inactivo)` }))]}
            onChange={(event) => update({ userId: event.target.value })}
          />
        )}
        <Input
          label="Desde"
          type="date"
          value={filters.from}
          max={filters.to || undefined}
          onChange={(event) => update({ from: event.target.value })}
        />
        <Input
          label="Hasta"
          type="date"
          value={filters.to}
          min={filters.from || undefined}
          onChange={(event) => update({ to: event.target.value })}
        />
        <Button
          variant="ghost"
          icon={FilterX}
          disabled={!hasFilters}
          onClick={() => {
            setResult((prev) => ({ ...prev, loading: true }));
            setPage(1);
            setFilters(EMPTY_FILTERS);
          }}
        >
          Limpiar
        </Button>
      </div>

      {result.loading ? (
        <div className="audit-loading" aria-busy="true">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} height="52px" radius="10px" />
          ))}
        </div>
      ) : days.length === 0 ? (
        <EmptyState
          icon={FileClock}
          title={hasFilters ? 'No hay registros con esos filtros' : 'Aún no hay eventos registrados'}
          description={hasFilters ? 'Cambia o limpia los filtros.' : 'Los cambios y los inicios de sesión aparecerán aquí.'}
        />
      ) : (
        <ol className="audit-log">
          {days.map((day) => (
            <li key={day.key}>
              <h4 className="audit-log__day">{day.label}</h4>
              <ul className="audit-log__entries">
                {day.logs.map((log, index) => (
                  <AuditEntry key={log.id} log={log} index={index} timeZone={timeZone} />
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}

      {result.meta && result.rows.length > 0 && (
        <Pagination meta={result.meta} onPageChange={(next) => update({ page: next })} disabled={result.loading} />
      )}
    </Card>
  );
}
