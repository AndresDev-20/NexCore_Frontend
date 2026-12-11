import { Pencil, Plus, Search, Tag, Trash2, Users2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useOutletContext } from 'react-router-dom';
import { createPicker, createPickingPrice, deletePicker, deletePickingPrice, listPickers, listPickingPrices, updatePicker } from '../../../api/coffee.api';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DataTable } from '../../../components/DataTable/DataTable';
import { Input } from '../../../components/Form/Input';
import { Modal } from '../../../components/Modal/Modal';
import { Switch } from '../../../components/Switch/Switch';
import { useAuth } from '../../../hooks/useAuth';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { applyServerErrors, dirtyValues } from '../../../utils/forms';
import { parseMoneyInput } from '../../../utils/money-input';
import { moneyValidator } from '../../finance/finance-labels';
import { kilosText } from '../coffee-labels';

/**
 * Recolectores de NexCoffe (Fase 35): quiénes recogen, cuánto han cogido y
 * cuánto se les debe; y el precio del kilo recogido, que puede cambiar desde
 * una fecha (cada pesaje guarda el precio con el que se anotó).
 */
export function PickersPage() {
  const { user: me, can } = useAuth();
  const toast = useToast();
  const { lookups, reloadLookups } = useOutletContext();
  const canHarvest = can('coffee.harvest');
  const today = todayIn(me.company?.timezone);
  const currency = lookups?.baseCurrency ?? 'COP';
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search.trim());
  const [includeInactive, setIncludeInactive] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [state, setState] = useState({ key: null, rows: [] });
  const [prices, setPrices] = useState(null);
  const [editing, setEditing] = useState(null);
  const [pricing, setPricing] = useState(false);

  const key = `${debounced}|${includeInactive}|${refresh}`;
  useEffect(() => {
    let active = true;
    listPickers({ search: debounced || undefined, includeInactive: includeInactive || undefined })
      .then((rows) => active && setState({ key, rows }))
      .catch((error) => {
        if (!active) return;
        setState({ key, rows: [] });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar los recolectores' });
      });
    listPickingPrices()
      .then((data) => active && setPrices(data))
      .catch(() => active && setPrices({ rows: [], current: null }));
    return () => {
      active = false;
    };
  }, [key, debounced, includeInactive, toast]);

  const changed = () => {
    setRefresh((n) => n + 1);
    reloadLookups();
  };

  const removePrice = async (price) => {
    try {
      await deletePickingPrice(price.id);
      toast.success(`Se quitó el precio desde el ${formatDateOnly(price.effectiveFrom)}. Los pesajes ya anotados conservan su precio.`);
      changed();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo quitar el precio' });
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Recolector',
      render: (r) => (
        <span className="finance-cell">
          <span className="finance-cell__main">{r.name}</span>
          <span className="finance-cell__meta">{[r.documentNumber && `C.C. ${r.documentNumber}`, r.phone].filter(Boolean).join(' · ') || (r.isActive ? 'Activo' : 'Inactivo')}</span>
        </span>
      ),
    },
    { key: 'kilos', header: 'Ha cogido', align: 'right', render: (r) => <span className="tabular-nums">{kilosText(r.stats.kilos)}</span> },
    { key: 'amount', header: 'Ha ganado', align: 'right', render: (r) => <span className="tabular-nums">{formatMoney(r.stats.amount, currency)}</span> },
    {
      key: 'owed',
      header: 'Se le debe',
      align: 'right',
      render: (r) => (r.stats.unpaidAmount === '0.00' ? <span className="coffee-muted-value">—</span> : <strong className="tabular-nums coffee-owed">{formatMoney(r.stats.unpaidAmount, currency)}</strong>),
    },
    { key: 'last', header: 'Último pesaje', mobile: 'hide', render: (r) => (r.stats.lastWeighDate ? formatDateOnly(r.stats.lastWeighDate) : '—') },
    { key: 'status', header: 'Estado', mobile: 'hide', render: (r) => <Badge tone={r.isActive ? 'success' : 'neutral'} dot>{r.isActive ? 'Activo' : 'Inactivo'}</Badge> },
  ];

  return (
    <>
      <Card
        title="Precio del kilo recogido"
        subtitle={prices?.current ? `Desde el ${formatDateOnly(prices.current.effectiveFrom)}` : 'Todavía no hay precio: anótalo antes del primer pesaje'}
        actions={canHarvest ? <Button icon={Tag} variant="secondary" onClick={() => setPricing(true)}>Cambiar precio</Button> : undefined}
      >
        <p className="coffee-price">
          <strong className="tabular-nums">{prices?.current ? formatMoney(prices.current.pricePerKg, currency) : '—'}</strong>
          <span>por kilo</span>
        </p>
        {prices?.rows.length > 1 && (
          <ul className="coffee-price-history">
            {prices.rows.map((p) => (
              <li key={p.id}>
                <span>Desde {formatDateOnly(p.effectiveFrom)}</span>
                <span className="tabular-nums">{formatMoney(p.pricePerKg, currency)}</span>
                {canHarvest && (
                  <Button variant="ghost" size="sm" iconOnly icon={Trash2} aria-label={`Quitar el precio desde ${formatDateOnly(p.effectiveFrom)}`} onClick={() => removePrice(p)} />
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card
        flush
        title="Recolectores"
        actions={canHarvest ? <Button icon={Plus} onClick={() => setEditing({})}>Agregar recolector</Button> : undefined}
      >
        <div className="coffee-toolbar">
          <Input icon={Search} placeholder="Buscar por nombre, cédula o teléfono" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Buscar recolectores" />
          <label className="coffee-toolbar__switch">
            <Switch checked={includeInactive} onChange={setIncludeInactive} label="Ver también los inactivos" />
            Ver inactivos
          </label>
        </div>
        <DataTable
          caption="Recolectores"
          columns={columns}
          rows={state.key === key ? state.rows : []}
          loading={state.key !== key}
          skeletonRows={4}
          onRowClick={canHarvest ? (r) => setEditing({ picker: r }) : undefined}
          empty={{ icon: Users2, title: 'Sin recolectores', description: 'Agrega a quienes recogen el café para anotarles los kilos cada día.' }}
        />
      </Card>

      <PickerFormModal state={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); changed(); }} />
      <PriceFormModal open={pricing} today={today} current={prices?.current} currency={currency} onClose={() => setPricing(false)} onSaved={() => { setPricing(false); changed(); }} />
    </>
  );
}

/** state: null | {} (nuevo) | { picker } (editar). */
function PickerFormModal({ state, onClose, onSaved }) {
  const picker = state?.picker ?? null;
  return (
    <Modal open={Boolean(state)} onClose={onClose} title={picker ? picker.name : 'Agregar recolector'} description="La cédula y el teléfono son opcionales.">
      {state && <PickerForm key={picker?.id ?? 'new'} picker={picker} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function PickerForm({ picker, onCancel, onSaved }) {
  const toast = useToast();
  const [deleting, setDeleting] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm({
    defaultValues: { name: picker?.name ?? '', documentNumber: picker?.documentNumber ?? '', phone: picker?.phone ?? '', notes: picker?.notes ?? '', isActive: picker?.isActive ?? true },
  });
  const isActive = useWatch({ control, name: 'isActive' });

  const onSubmit = async (values) => {
    const payload = { name: values.name.trim(), documentNumber: values.documentNumber.trim() || null, phone: values.phone.trim() || null, notes: values.notes.trim() || null, isActive: values.isActive };
    try {
      if (picker) {
        const changes = dirtyValues(dirtyFields, payload);
        if (Object.keys(changes).length === 0) return onCancel();
        await updatePicker(picker.id, changes);
        toast.success(`Se guardaron los datos de ${payload.name}.`);
      } else {
        await createPicker({ name: payload.name, documentNumber: payload.documentNumber, phone: payload.phone, notes: payload.notes });
        toast.success(`${payload.name} ya puede recibir pesajes.`, { title: 'Recolector agregado' });
      }
      onSaved();
    } catch (error) {
      if (applyServerErrors(error, setError, ['name', 'documentNumber', 'phone', 'notes'])) return;
      toast.error(errorMessage(error), { title: 'No se pudo guardar' });
    }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await deletePicker(picker.id);
      toast.success(`Se eliminó a ${picker.name}.`);
      onSaved();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo eliminar' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <form className="finance-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="finance-form__grid">
        <Input label="Nombre" required className="finance-form__full" data-autofocus error={errors.name?.message} {...register('name', { validate: (v) => (v.trim().length >= 2 && v.trim().length <= 120) || 'Entre 2 y 120 caracteres' })} />
        <Input label="Cédula" inputMode="numeric" error={errors.documentNumber?.message} {...register('documentNumber', { maxLength: { value: 30, message: 'Máximo 30 caracteres' } })} />
        <Input label="Teléfono" inputMode="tel" error={errors.phone?.message} {...register('phone', { maxLength: { value: 30, message: 'Máximo 30 caracteres' } })} />
        <Input label="Notas" className="finance-form__full" error={errors.notes?.message} {...register('notes', { maxLength: { value: 500, message: 'Máximo 500 caracteres' } })} />
        {picker && (
          <label className="coffee-toolbar__switch finance-form__full">
            <Switch checked={isActive} onChange={(v) => setValue('isActive', v, { shouldDirty: true })} label="Activo" />
            {isActive ? 'Activo: aparece en la cosecha' : 'Inactivo: no aparece en la cosecha'}
          </label>
        )}
      </div>
      <div className="finance-form__actions">
        {picker && picker.stats.kilos === '0.00' && (
          <Button variant="ghost" icon={Trash2} onClick={remove} loading={deleting} className="finance-form__danger">
            Eliminar
          </Button>
        )}
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" icon={picker ? Pencil : Plus} loading={isSubmitting}>
          {picker ? 'Guardar' : 'Agregar'}
        </Button>
      </div>
    </form>
  );
}

function PriceFormModal({ open, today, current, currency, onClose, onSaved }) {
  return (
    <Modal open={open} onClose={onClose} title="Cambiar el precio del kilo" description="El nuevo precio vale desde la fecha que elijas. Los pesajes ya anotados conservan el precio con el que se anotaron.">
      {open && <PriceForm today={today} current={current} currency={currency} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function PriceForm({ today, current, currency, onCancel, onSaved }) {
  const toast = useToast();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { effectiveFrom: today, pricePerKg: '', notes: '' } });

  const onSubmit = async (values) => {
    try {
      const saved = await createPickingPrice({ effectiveFrom: values.effectiveFrom, pricePerKg: parseMoneyInput(values.pricePerKg), notes: values.notes.trim() || undefined });
      toast.success(`Desde el ${formatDateOnly(saved.effectiveFrom)}, el kilo se paga a ${formatMoney(saved.pricePerKg, currency)}.`, { title: 'Precio guardado' });
      onSaved();
    } catch (error) {
      if (applyServerErrors(error, setError, ['effectiveFrom', 'pricePerKg', 'notes'])) return;
      toast.error(errorMessage(error), { title: 'No se pudo guardar el precio' });
    }
  };

  return (
    <form className="finance-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="finance-form__grid">
        <Input
          label={`Precio del kilo (${currency})`}
          required
          inputMode="decimal"
          placeholder={current ? String(Number(current.pricePerKg)) : '1.000'}
          data-autofocus
          error={errors.pricePerKg?.message}
          {...register('pricePerKg', { validate: moneyValidator(parseMoneyInput, { required: true, positive: true }) })}
        />
        <Input label="Desde" type="date" required error={errors.effectiveFrom?.message} {...register('effectiveFrom', { required: 'Elige la fecha' })} />
        <Input label="Notas" className="finance-form__full" error={errors.notes?.message} {...register('notes', { maxLength: { value: 300, message: 'Máximo 300 caracteres' } })} />
      </div>
      <div className="finance-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting}>
          Guardar precio
        </Button>
      </div>
    </form>
  );
}
