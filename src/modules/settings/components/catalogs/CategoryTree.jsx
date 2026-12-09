import { ArrowDownLeft, ArrowUpRight, ChevronRight, FolderTree, Pencil, Plus, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { listCategories, updateCategory } from '../../../../api/catalogs.api';
import { Badge } from '../../../../components/Badge/Badge';
import { Button } from '../../../../components/Button/Button';
import { Card } from '../../../../components/Card/Card';
import { EmptyState } from '../../../../components/EmptyState/EmptyState';
import { Segmented } from '../../../../components/Segmented/Segmented';
import { Skeleton } from '../../../../components/Skeleton/Skeleton';
import { Switch } from '../../../../components/Switch/Switch';
import { useToast } from '../../../../hooks/useToast';
import { errorMessage } from '../../../../utils/errors';
import { CategoryFormModal } from './CategoryFormModal';
import './Catalogs.css';

const TYPE_LABEL = { income: 'ingreso', expense: 'gasto del negocio', personal: 'gasto personal' };

/**
 * Categorías de ingresos y gastos en árbol (categoría → subcategorías).
 * Reglas visibles para el usuario: dos niveles como máximo, el tipo se hereda,
 * no se borran (se desactivan) y no se desactiva una categoría con
 * subcategorías activas.
 */
export function CategoryTree({ canManage }) {
  const toast = useToast();
  const [type, setType] = useState('income');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [tree, setTree] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [collapsed, setCollapsed] = useState(() => new Set());
  const [busyId, setBusyId] = useState(null);
  const [modal, setModal] = useState(null); // { mode, category?, parent? }

  useEffect(() => {
    let active = true;
    listCategories({ includeInactive })
      .then((data) => {
        if (active) setTree(data);
      })
      .catch((error) => {
        if (active) toast.error(errorMessage(error), { title: 'No se pudieron cargar las categorías' });
      });
    return () => {
      active = false;
    };
  }, [includeInactive, refreshKey, toast]);

  const refresh = () => setRefreshKey((key) => key + 1);
  const roots = (tree ?? []).filter((category) => category.type === type);
  const count = (t) => (tree ?? []).filter((category) => category.type === t).length;

  const toggleCollapsed = (id) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const setActive = async (category, isActive) => {
    setBusyId(category.id);
    try {
      await updateCategory(category.id, { isActive });
      toast.success(`"${category.name}" quedó ${isActive ? 'activa' : 'inactiva'}.`);
      refresh();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo cambiar el estado' });
    } finally {
      setBusyId(null);
    }
  };

  const renderRow = (category, { child = false, parent = null, index = 0 } = {}) => {
    const children = category.children ?? [];
    const isCollapsed = collapsed.has(category.id);
    const inactiveParent = child && parent && !parent.isActive;

    return (
      <div
        className={[
          'category-tree__row',
          child && 'category-tree__row--child',
          !category.isActive && 'category-tree__row--inactive',
        ]
          .filter(Boolean)
          .join(' ')}
        style={{ '--i': index }}
      >
        {!child ? (
          <button
            type="button"
            className={`category-tree__toggle${isCollapsed ? '' : ' category-tree__toggle--open'}`}
            onClick={() => toggleCollapsed(category.id)}
            disabled={children.length === 0}
            aria-expanded={children.length > 0 ? !isCollapsed : undefined}
            aria-label={`${isCollapsed ? 'Mostrar' : 'Ocultar'} subcategorías de ${category.name}`}
          >
            <ChevronRight aria-hidden="true" />
          </button>
        ) : (
          <span className="category-tree__branch" aria-hidden="true" />
        )}

        <span className="category-tree__label">
          <span className="category-tree__name">{category.name}</span>
          {category.description && <span className="category-tree__description">{category.description}</span>}
        </span>

        <span className="category-tree__badges">
          {!child && children.length > 0 && (
            <span className="category-tree__count">
              {children.length} {children.length === 1 ? 'subcategoría' : 'subcategorías'}
            </span>
          )}
          {category.isSystem && <Badge>Base</Badge>}
          {!category.isActive && <Badge tone="warning">Inactiva</Badge>}
        </span>

        {canManage && (
          <span className="category-tree__actions">
            {!child && category.isActive && (
              <Button
                variant="ghost"
                size="sm"
                icon={Plus}
                iconOnly
                title="Agregar subcategoría"
                aria-label={`Agregar subcategoría a ${category.name}`}
                onClick={() => setModal({ mode: 'create', parent: category })}
              />
            )}
            <Button
              variant="ghost"
              size="sm"
              icon={Pencil}
              iconOnly
              title="Editar"
              aria-label={`Editar ${category.name}`}
              onClick={() => setModal({ mode: 'edit', category, parent })}
            />
            <Switch
              checked={category.isActive}
              busy={busyId === category.id}
              disabled={inactiveParent && !category.isActive}
              title={inactiveParent && !category.isActive ? 'Primero activa la categoría padre' : undefined}
              label={`${category.isActive ? 'Desactivar' : 'Activar'} ${category.name}`}
              onChange={(next) => setActive(category, next)}
            />
          </span>
        )}
      </div>
    );
  };

  return (
    <Card
      title="Categorías"
      subtitle="Clasifican ingresos y gastos en reportes y en el cálculo de rentabilidad."
      flush
      actions={
        canManage && (
          <Button size="sm" icon={Plus} onClick={() => setModal({ mode: 'create', parent: null })}>
            Nueva categoría
          </Button>
        )
      }
    >
      <div className="category-tree__toolbar">
        <Segmented
          label="Tipo de categoría"
          value={type}
          onChange={setType}
          options={[
            { value: 'income', label: 'Ingresos', icon: ArrowDownLeft, count: tree ? count('income') : undefined },
            { value: 'expense', label: 'Gastos del negocio', icon: ArrowUpRight, count: tree ? count('expense') : undefined },
            { value: 'personal', label: 'Gastos personales', icon: Wallet, count: tree ? count('personal') : undefined },
          ]}
        />
        <label className="category-tree__inactive-toggle">
          <Switch
            checked={includeInactive}
            onChange={setIncludeInactive}
            label="Mostrar categorías inactivas"
          />
          Mostrar inactivas
        </label>
      </div>

      {!tree ? (
        <div className="category-tree__loading">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} height="48px" radius="10px" />
          ))}
        </div>
      ) : roots.length === 0 ? (
        <EmptyState
          icon={FolderTree}
          title={`No hay categorías de ${TYPE_LABEL[type]}`}
          description={includeInactive ? undefined : 'Activa "Mostrar inactivas" si desactivaste alguna.'}
        />
      ) : (
        <ul className="category-tree" key={type}>
          {roots.map((root, index) => (
            <li key={root.id} className="category-tree__group">
              {renderRow(root, { index })}
              {root.children.length > 0 && !collapsed.has(root.id) && (
                <ul className="category-tree__children">
                  {root.children.map((child, childIndex) => (
                    <li key={child.id}>{renderRow(child, { child: true, parent: root, index: childIndex })}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}

      <p className="category-tree__rules">
        Máximo dos niveles · Las subcategorías heredan el tipo · No se borran: se desactivan · Para
        desactivar una categoría primero desactiva sus subcategorías.
      </p>

      <CategoryFormModal
        state={modal}
        type={type}
        onClose={() => setModal(null)}
        onSaved={() => {
          setModal(null);
          refresh();
        }}
      />
    </Card>
  );
}
