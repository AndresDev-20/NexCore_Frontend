import {
  AtSign,
  CalendarClock,
  DollarSign,
  FolderKanban,
  Hash,
  Plus,
  Receipt,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DataTable } from '../../../components/DataTable/DataTable';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { KpiCard } from '../../../components/KpiCard/KpiCard';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import './ComponentsShowcase.css';

/*
 * DATOS DE EJEMPLO — solo para la página de sistema de diseño (desarrollo).
 * No representan información real de Nexoon.
 */
const SAMPLE_ROWS = Array.from({ length: 23 }, (_, index) => {
  const n = index + 1;
  const statuses = ['paid', 'pending', 'overdue'];
  return {
    id: n,
    code: `CXC-${String(n).padStart(4, '0')}`,
    client: `Cliente de ejemplo ${String.fromCharCode(65 + (index % 26))}`,
    dueDate: `2026-11-${String(Math.min(n, 30)).padStart(2, '0')}`,
    amount: String((n * 1375000 + 250000.5).toFixed(2)),
    currency: n % 4 === 0 ? 'USD' : 'COP',
    status: statuses[index % 3],
  };
});

const STATUS_BADGE = {
  paid: { tone: 'success', label: 'Pagado' },
  pending: { tone: 'warning', label: 'Pendiente' },
  overdue: { tone: 'danger', label: 'Vencido' },
};

const PAGE_SIZE = 5;

function compareRows(a, b, key) {
  if (key === 'amount') return Number(a.amount) - Number(b.amount); // solo para ordenar la demo
  return String(a[key]).localeCompare(String(b[key]), 'es');
}

export function ComponentsShowcase() {
  const toast = useToast();
  const [sort, setSort] = useState({ key: 'dueDate', order: 'asc' });
  const [page, setPage] = useState(1);
  const [loadingTable, setLoadingTable] = useState(false);
  const [emptyTable, setEmptyTable] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [alertVisible, setAlertVisible] = useState(true);

  // En la app real el backend ordena y pagina; aquí se simula en memoria.
  const { rows, meta } = useMemo(() => {
    const source = emptyTable ? [] : [...SAMPLE_ROWS];
    source.sort((a, b) => compareRows(a, b, sort.key) * (sort.order === 'asc' ? 1 : -1));
    const total = source.length;
    return {
      rows: source.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
      meta: { page, limit: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) },
    };
  }, [sort, page, emptyTable]);

  const simulateLoading = () => {
    setLoadingTable(true);
    window.setTimeout(() => setLoadingTable(false), 1400);
  };

  const columns = [
    { key: 'code', header: 'Código', sortable: true, width: '120px' },
    { key: 'client', header: 'Cliente', sortable: true },
    {
      key: 'dueDate',
      header: 'Vence',
      sortable: true,
      render: (row) => formatDateOnly(row.dueDate),
    },
    {
      key: 'status',
      header: 'Estado',
      render: (row) => (
        <Badge tone={STATUS_BADGE[row.status].tone} dot>
          {STATUS_BADGE[row.status].label}
        </Badge>
      ),
    },
    {
      key: 'amount',
      header: 'Saldo',
      align: 'right',
      sortable: true,
      render: (row) => formatMoney(row.amount, row.currency),
    },
  ];

  const handleSave = () => {
    setShowErrors(true);
    setSaving(true);
    window.setTimeout(() => {
      setSaving(false);
      setModalOpen(false);
      setShowErrors(false);
      toast.success('El formulario de ejemplo se cerró correctamente.', { title: 'Guardado' });
    }, 1200);
  };

  return (
    <div className="components-showcase">
      <p className="components-showcase__notice">
        Los valores de esta sección son <strong>datos de ejemplo</strong> para revisar el diseño.
      </p>

      {/* KPI */}
      <div className="components-showcase__kpis">
        <div className="animate-in" style={{ '--i': 1 }}>
          <KpiCard
            label="Ingresos del mes"
            value={formatMoney('48250000', 'COP')}
            icon={Wallet}
            tone="primary"
            trend={{ direction: 'up', label: '12,4 %', positive: true }}
            hint="vs. mes anterior"
          />
        </div>
        <div className="animate-in" style={{ '--i': 2 }}>
          <KpiCard
            label="Gastos del mes"
            value={formatMoney('17930000', 'COP')}
            icon={Receipt}
            tone="danger"
            trend={{ direction: 'up', label: '4,1 %', positive: false }}
            hint="vs. mes anterior"
          />
        </div>
        <div className="animate-in" style={{ '--i': 3 }}>
          <KpiCard
            label="MRR"
            value={formatMoney('3150.75', 'USD')}
            icon={DollarSign}
            tone="success"
            trend={{ direction: 'flat', label: 'Sin cambio' }}
          />
        </div>
        <div className="animate-in" style={{ '--i': 4 }}>
          <KpiCard label="Proyectos activos" value="—" icon={FolderKanban} tone="neutral" loading />
        </div>
      </div>

      {/* Tabla */}
      <Card
        title="Tabla de datos"
        subtitle="Ordena por columna, cambia de página o prueba los estados."
        flush
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={simulateLoading}>
              Simular carga
            </Button>
            <Button variant="ghost" size="sm" onClick={() => {
              setEmptyTable((value) => !value);
              setPage(1);
            }}>
              {emptyTable ? 'Con datos' : 'Sin datos'}
            </Button>
          </>
        }
      >
        <DataTable
          caption="Cuentas por cobrar de ejemplo"
          columns={columns}
          rows={rows}
          loading={loadingTable}
          sort={sort}
          onSortChange={(next) => {
            setSort(next);
            setPage(1);
          }}
          pagination={meta}
          onPageChange={setPage}
          onRowClick={(row) => toast.info(`Abrirías el detalle de ${row.code}.`)}
          empty={{
            title: 'Aún no hay cuentas por cobrar',
            description: 'Cuando registres la primera aparecerá en esta tabla.',
            action: (
              <Button size="sm" icon={Plus}>
                Nueva cuenta por cobrar
              </Button>
            ),
          }}
        />
      </Card>

      <div className="components-showcase__grid">
        {/* Alertas y toasts */}
        <Card title="Alertas y notificaciones">
          <div className="components-showcase__stack">
            {alertVisible && (
              <Alert tone="info" title="Información" onClose={() => setAlertVisible(false)}>
                Este aviso se puede cerrar.
              </Alert>
            )}
            <Alert tone="success" title="Pago registrado">
              El saldo de la cuenta se actualizó.
            </Alert>
            <Alert tone="warning" title="Renovación próxima">
              Un servicio vence en 7 días.
            </Alert>
            <Alert tone="danger" title="No se pudo guardar">
              Revisa los campos marcados.
            </Alert>
            <div className="components-showcase__row">
              <Button variant="secondary" size="sm" onClick={() => toast.success('Operación completada.')}>
                Toast éxito
              </Button>
              <Button variant="secondary" size="sm" onClick={() => toast.info('Tienes 3 tareas para hoy.')}>
                Toast info
              </Button>
              <Button variant="secondary" size="sm" onClick={() => toast.warning('La tasa de cambio no se ha actualizado hoy.', { title: 'Atención' })}>
                Toast aviso
              </Button>
              <Button variant="secondary" size="sm" onClick={() => toast.error('No se pudo conectar con el servidor.', { title: 'Error' })}>
                Toast error
              </Button>
            </div>
          </div>
        </Card>

        {/* Formularios */}
        <Card
          title="Formularios y modal"
          subtitle="Campos con icono, sufijo, ayuda y error."
          footer={
            <Button icon={Plus} onClick={() => setModalOpen(true)}>
              Abrir modal de ejemplo
            </Button>
          }
        >
          <div className="components-showcase__form">
            <Input label="Nombre del cliente" placeholder="Razón social" required />
            <Input label="Correo" type="email" icon={AtSign} placeholder="correo@empresa.com" hint="Se usa para enviar recordatorios." />
            <Input label="Valor" inputMode="decimal" placeholder="0,00" suffix="COP" />
            <Select
              label="Moneda"
              defaultValue=""
              placeholder="Selecciona"
              options={[
                { value: 'COP', label: 'Peso colombiano (COP)' },
                { value: 'USD', label: 'Dólar (USD)' },
              ]}
            />
            <Input label="NIT" icon={Hash} defaultValue="900.123" error="El NIT no es válido." />
            <Input label="Deshabilitado" defaultValue="No editable" disabled />
          </div>
        </Card>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Nueva cuenta por cobrar"
        description="Ejemplo de formulario dentro de un modal."
        dismissible={!saving}
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button onClick={handleSave} loading={saving}>
              {saving ? 'Guardando…' : 'Guardar'}
            </Button>
          </>
        }
      >
        <div className="components-showcase__form components-showcase__form--single">
          <Input label="Cliente" placeholder="Busca un cliente" required />
          <Input
            label="Valor"
            inputMode="decimal"
            placeholder="0,00"
            suffix="COP"
            required
            error={showErrors ? 'Ingresa un valor mayor que cero.' : undefined}
          />
          <Input label="Fecha de vencimiento" type="date" icon={CalendarClock} />
          <Textarea label="Observaciones" placeholder="Condiciones, referencias, etc." />
        </div>
      </Modal>
    </div>
  );
}
