import { Mail, Pencil, Phone, Plus, Star, Trash2, UserRound } from 'lucide-react';
import { useState } from 'react';
import { deleteClientContact, updateClientContact } from '../../../api/client-contacts.api';
import { Avatar } from '../../../components/Avatar/Avatar';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { ContactFormModal } from './ContactFormModal';

/**
 * Contactos del cliente: el principal primero y destacado.
 * canCreate / canEdit ya consideran si el cliente está archivado.
 */
export function ContactsSection({ client, contacts, canCreate, canEdit, onChanged }) {
  const toast = useToast();
  const [formState, setFormState] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const makePrimary = async (contact) => {
    setBusyId(contact.id);
    try {
      await updateClientContact(contact.id, { isPrimary: true });
      toast.success(`${contact.fullName} es ahora el contacto principal.`);
      onChanged();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo cambiar el contacto principal' });
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    try {
      const { newPrimaryContactId } = await deleteClientContact(deleteTarget.id);
      const promoted = contacts.find((c) => c.id === newPrimaryContactId);
      toast.success(
        promoted
          ? `Se eliminó a ${deleteTarget.fullName}. ${promoted.fullName} es ahora el contacto principal.`
          : `Se eliminó a ${deleteTarget.fullName}.`
      );
      setDeleteTarget(null);
      onChanged();
    } catch (error) {
      setDeleteTarget(null);
      toast.error(errorMessage(error), { title: 'No se pudo eliminar el contacto' });
    }
  };

  const nextPrimary = deleteTarget?.isPrimary
    ? [...contacts].filter((c) => c.id !== deleteTarget.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0]
    : null;

  return (
    <Card
      title="Contactos"
      subtitle={contacts.length ? `${contacts.length} ${contacts.length === 1 ? 'persona' : 'personas'}` : undefined}
      actions={
        canCreate && (
          <Button size="sm" variant="secondary" icon={Plus} onClick={() => setFormState({ mode: 'create', clientId: client.id, isFirst: contacts.length === 0 })}>
            Agregar
          </Button>
        )
      }
    >
      {contacts.length === 0 ? (
        <EmptyState icon={UserRound} title="Sin contactos" description="Agrega a las personas con las que hablas en este cliente." />
      ) : (
        <ul className="contact-list">
          {contacts.map((contact, index) => (
            <li
              key={contact.id}
              className={`contact-card${contact.isPrimary ? ' contact-card--primary' : ''}`}
              style={{ '--i': index }}
            >
              <Avatar name={contact.fullName} size="sm" />
              <div className="contact-card__body">
                <p className="contact-card__name">
                  {contact.fullName}
                  {contact.isPrimary && (
                    <span className="contact-card__badge">
                      <Star aria-hidden="true" /> Principal
                    </span>
                  )}
                </p>
                {contact.jobTitle && <p className="contact-card__meta">{contact.jobTitle}</p>}
                <div className="contact-card__links">
                  {contact.phone && (
                    <a href={`tel:${contact.phone.replace(/\s/g, '')}`} className="client-cell__link">
                      <Phone aria-hidden="true" />
                      {contact.phone}
                    </a>
                  )}
                  {contact.email && (
                    <a href={`mailto:${contact.email}`} className="client-cell__link">
                      <Mail aria-hidden="true" />
                      <span className="client-cell__email">{contact.email}</span>
                    </a>
                  )}
                </div>
                {contact.notes && <p className="contact-card__notes">{contact.notes}</p>}
              </div>
              {canEdit && (
                <div className="contact-card__actions">
                  {!contact.isPrimary && (
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={Star}
                      iconOnly
                      title="Hacer principal"
                      aria-label={`Hacer principal a ${contact.fullName}`}
                      loading={busyId === contact.id}
                      onClick={() => makePrimary(contact)}
                    />
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={Pencil}
                    iconOnly
                    title="Editar"
                    aria-label={`Editar a ${contact.fullName}`}
                    onClick={() => setFormState({ mode: 'edit', contact })}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={Trash2}
                    iconOnly
                    title="Eliminar"
                    aria-label={`Eliminar a ${contact.fullName}`}
                    onClick={() => setDeleteTarget(contact)}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <ContactFormModal
        state={formState}
        onClose={() => setFormState(null)}
        onSaved={() => {
          setFormState(null);
          onChanged();
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="¿Eliminar el contacto?"
        message={
          deleteTarget
            ? `Se eliminará a ${deleteTarget.fullName}. Queda constancia en la auditoría.${
                nextPrimary ? ` ${nextPrimary.fullName} pasará a ser el contacto principal.` : ''
              }`
            : ''
        }
        confirmLabel="Eliminar"
        tone="danger"
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </Card>
  );
}
