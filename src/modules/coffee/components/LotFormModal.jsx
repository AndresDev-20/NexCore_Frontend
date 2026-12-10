import { useId } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { createLot, updateLot } from '../../../api/coffee.api';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { applyServerErrors, dirtyValues } from '../../../utils/forms';
import { LOT_STATUS_OPTIONS, VARIETY_SUGGESTIONS, ageText } from '../coffee-labels';
import { CoffeePlant } from './CoffeePlant';

const FIELDS = ['name', 'variety', 'trees', 'plantedOn', 'firstHarvestMonths', 'location', 'areaHectares', 'status', 'notes'];
const AREA_PATTERN = /^\d{1,6}([.,]\d{1,4})?$/;

/** Edad aproximada (para la vista previa mientras se escribe la fecha). */
function previewAge(plantedOn, today, harvestMonths) {
  if (!plantedOn || plantedOn > today) return null;
  const [y1, m1, d1] = plantedOn.split('-').map(Number);
  const [y2, m2, d2] = today.split('-').map(Number);
  let months = (y2 - y1) * 12 + (m2 - m1);
  if (d2 < d1) months -= 1;
  const days = Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1 + months, d1)) / 86_400_000);
  const total = Math.max(1, harvestMonths) * 30.44;
  const elapsed = (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000;
  const progress = Math.min(100, Math.floor((elapsed * 100) / total));
  const stage = months >= harvestMonths ? 'producing' : months >= Math.floor(harvestMonths * 0.75) ? 'flowering' : 'growing';
  return { months: Math.max(0, months), days: Math.max(0, days), progress, stage };
}

/**
 * Registrar o editar un lote de NexCoffe (Fase 34). La edad y la etapa se
 * calculan con la fecha de siembra; la vista previa muestra cómo va la mata.
 * lot: null = nuevo.
 */
export function LotFormModal({ open, lot, onClose, onSaved }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={lot ? `Editar ${lot.name}` : 'Registrar lote'}
      description={lot ? undefined : 'Cuántos árboles hay, qué semilla y cuándo se sembró. La edad del lote se calcula sola.'}
    >
      {open && <LotForm lot={lot} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function LotForm({ lot, onCancel, onSaved }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const today = todayIn(me.company?.timezone);
  const listId = useId();

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm({
    defaultValues: {
      name: lot?.name ?? '',
      variety: lot?.variety ?? '',
      trees: lot?.trees ? String(lot.trees) : '',
      plantedOn: lot?.plantedOn ?? '',
      firstHarvestMonths: String(lot?.firstHarvestMonths ?? 24),
      location: lot?.location ?? '',
      areaHectares: lot?.areaHectares ? String(Number(lot.areaHectares)) : '',
      status: lot?.status ?? 'active',
      notes: lot?.notes ?? '',
    },
  });

  const [plantedOn, harvestMonths] = useWatch({ control, name: ['plantedOn', 'firstHarvestMonths'] });
  const preview = previewAge(plantedOn, today, Number(harvestMonths) || 24);

  const toPayload = (values) => ({
    name: values.name.trim(),
    variety: values.variety.trim(),
    trees: Number(values.trees),
    plantedOn: values.plantedOn,
    firstHarvestMonths: Number(values.firstHarvestMonths),
    location: values.location.trim() || null,
    areaHectares: values.areaHectares.trim() ? values.areaHectares.trim().replace(',', '.') : null,
    notes: values.notes.trim() || null,
    ...(lot ? { status: values.status } : {}),
  });

  const onSubmit = async (values) => {
    try {
      const payload = toPayload(values);
      const saved = lot ? await updateLot(lot.id, dirtyValues(dirtyFields, payload)) : await createLot(payload);
      toast.success(lot ? `${saved.name} quedó actualizado.` : `${saved.code} · ${saved.name}: ${saved.trees.toLocaleString('es-CO')} árboles de ${saved.variety}.`, {
        title: lot ? 'Lote actualizado' : 'Lote registrado',
      });
      onSaved(saved);
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      toast.error(errorMessage(error), { title: 'No se pudo guardar el lote' });
    }
  };

  return (
    <form className="finance-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      {preview && (
        <div className="coffee-lot-preview" aria-live="polite">
          <CoffeePlant progress={preview.progress} stage={preview.stage} size={96} />
          <p>
            <strong>{ageText(preview)}</strong>
            <span>sembrado · {preview.progress} % del camino a la primera cosecha</span>
          </p>
        </div>
      )}
      <div className="finance-form__grid">
        <Input
          label="Nombre del lote"
          required
          placeholder="Lote La Loma"
          data-autofocus
          error={errors.name?.message}
          {...register('name', { validate: (v) => (v.trim().length >= 2 && v.trim().length <= 120) || 'Entre 2 y 120 caracteres' })}
        />
        <Input
          label="Semilla o variedad"
          required
          placeholder="Castillo"
          list={listId}
          error={errors.variety?.message}
          {...register('variety', { validate: (v) => (v.trim().length >= 2 && v.trim().length <= 80) || 'Escribe la variedad' })}
        />
        <datalist id={listId}>
          {VARIETY_SUGGESTIONS.map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
        <Input
          label="Árboles sembrados"
          required
          inputMode="numeric"
          placeholder="2500"
          error={errors.trees?.message}
          {...register('trees', { validate: (v) => (/^\d{1,8}$/.test(String(v).trim()) && Number(v) >= 1 && Number(v) <= 10_000_000) || 'Escribe un número entero de árboles' })}
        />
        <Input
          label="Fecha de siembra"
          type="date"
          required
          max={today}
          error={errors.plantedOn?.message}
          {...register('plantedOn', { required: 'Elige la fecha de siembra', validate: (v) => v <= today || 'No puede ser futura' })}
        />
        <Input
          label="Meses a la primera cosecha"
          inputMode="numeric"
          hint="Normalmente 24 (2 años)"
          error={errors.firstHarvestMonths?.message}
          {...register('firstHarvestMonths', { validate: (v) => (/^\d{1,2}$/.test(String(v).trim()) && Number(v) >= 6 && Number(v) <= 60) || 'Entre 6 y 60 meses' })}
        />
        <Input
          label="Área (hectáreas)"
          inputMode="decimal"
          placeholder="1,5"
          error={errors.areaHectares?.message}
          {...register('areaHectares', { validate: (v) => !v.trim() || (AREA_PATTERN.test(v.trim()) && Number(v.replace(',', '.')) > 0) || 'Escribe el área, por ejemplo 1,5' })}
        />
        <Input
          label="Vereda o ubicación"
          placeholder="Vereda El Diviso"
          className={lot ? undefined : 'finance-form__full'}
          error={errors.location?.message}
          {...register('location', { maxLength: { value: 200, message: 'Máximo 200 caracteres' } })}
        />
        {lot && <Select label="Estado" options={LOT_STATUS_OPTIONS} hint="Retirado: deja de contar en el panel" {...register('status')} />}
        <Textarea label="Notas" rows={2} className="finance-form__full" error={errors.notes?.message} {...register('notes', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })} />
      </div>
      <div className="finance-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {lot ? 'Guardar cambios' : 'Registrar lote'}
        </Button>
      </div>
    </form>
  );
}
