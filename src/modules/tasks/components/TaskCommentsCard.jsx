import { MessageSquare, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { addTaskComment, deleteTaskComment, editTaskComment, listTaskComments } from '../../../api/tasks.api';
import { Avatar } from '../../../components/Avatar/Avatar';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { Textarea } from '../../../components/Form/Textarea';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDateTime } from '../../../utils/format';

const MAX = 5000;

/**
 * Comentarios de la tarea: los escribe quien la ve; solo el autor edita el suyo
 * (queda marcado como editado) y lo elimina el autor o quien tiene tasks.delete.
 */
export function TaskCommentsCard({ taskId }) {
  const { can } = useAuth();
  const toast = useToast();
  const canModerate = can('tasks.delete');
  const [state, setState] = useState({ taskId: null, comments: [] });
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [editing, setEditing] = useState(null); // { id, body }
  const [savingEdit, setSavingEdit] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  useEffect(() => {
    let active = true;
    listTaskComments(taskId)
      .then((comments) => active && setState({ taskId, comments }))
      .catch((error) => {
        if (!active) return;
        setState({ taskId, comments: [] });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar los comentarios' });
      });
    return () => {
      active = false;
    };
  }, [taskId, toast]);

  const loading = state.taskId !== taskId;
  const { comments } = state;
  const setComments = (fn) => setState((s) => ({ ...s, comments: fn(s.comments) }));

  const send = async (event) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    try {
      const created = await addTaskComment(taskId, body);
      setComments((list) => [...list, created]);
      setDraft('');
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo publicar el comentario' });
    } finally {
      setSending(false);
    }
  };

  const saveEdit = async () => {
    const body = editing.body.trim();
    if (!body) return;
    setSavingEdit(true);
    try {
      const saved = await editTaskComment(editing.id, body);
      setComments((list) => list.map((c) => (c.id === saved.id ? saved : c)));
      setEditing(null);
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo editar el comentario' });
    } finally {
      setSavingEdit(false);
    }
  };

  const remove = async () => {
    try {
      await deleteTaskComment(toDelete.id);
      setComments((list) => list.filter((c) => c.id !== toDelete.id));
      toast.success('El comentario se eliminó.');
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo eliminar el comentario' });
    } finally {
      setToDelete(null);
    }
  };

  return (
    <Card title="Comentarios" subtitle={loading ? undefined : comments.length ? `${comments.length} en total` : undefined}>
      <div className="tsk-comments">
        {loading ? (
          <Skeleton height="80px" radius="10px" />
        ) : comments.length === 0 ? (
          <p className="tsk-comments__empty">
            <MessageSquare aria-hidden="true" /> Aún no hay comentarios. Deja aquí avances, dudas o decisiones.
          </p>
        ) : (
          <ol className="tsk-comments__list">
            {comments.map((c) => (
              <li key={c.id} className="tsk-comment">
                <Avatar name={c.author?.fullName ?? '?'} size="sm" muted={!c.author} />
                <div className="tsk-comment__main">
                  <div className="tsk-comment__head">
                    <strong>{c.author?.fullName ?? 'Usuario eliminado'}</strong>
                    <time dateTime={c.createdAt}>{formatDateTime(c.createdAt)}</time>
                    {c.editedAt && <span className="tsk-comment__edited" title={`Editado ${formatDateTime(c.editedAt)}`}>(editado)</span>}
                    <span className="tsk-comment__actions">
                      {c.isMine && editing?.id !== c.id && (
                        <Button variant="ghost" size="sm" iconOnly icon={Pencil} aria-label="Editar comentario" title="Editar" onClick={() => setEditing({ id: c.id, body: c.body })} />
                      )}
                      {(c.isMine || canModerate) && editing?.id !== c.id && (
                        <Button variant="ghost" size="sm" iconOnly icon={Trash2} aria-label="Eliminar comentario" title="Eliminar" onClick={() => setToDelete(c)} />
                      )}
                    </span>
                  </div>
                  {editing?.id === c.id ? (
                    <div className="tsk-comment__edit">
                      <Textarea
                        aria-label="Editar comentario"
                        rows={3}
                        maxLength={MAX}
                        value={editing.body}
                        onChange={(event) => setEditing((e) => ({ ...e, body: event.target.value }))}
                        autoFocus
                      />
                      <div className="tsk-comment__edit-actions">
                        <Button variant="ghost" size="sm" onClick={() => setEditing(null)} disabled={savingEdit}>
                          Cancelar
                        </Button>
                        <Button size="sm" loading={savingEdit} disabled={!editing.body.trim() || editing.body.trim() === c.body} onClick={saveEdit}>
                          Guardar
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="tsk-comment__body">{c.body}</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}

        <form className="tsk-comments__form" onSubmit={send}>
          <Textarea
            aria-label="Nuevo comentario"
            rows={3}
            maxLength={MAX}
            placeholder="Escribe un comentario…"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) send(event);
            }}
          />
          <div className="tsk-comments__form-actions">
            <small>Ctrl + Enter para publicar</small>
            <Button type="submit" size="sm" loading={sending} disabled={!draft.trim()}>
              Comentar
            </Button>
          </div>
        </form>
      </div>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Eliminar comentario"
        message={toDelete && !toDelete.isMine ? `Se eliminará el comentario de ${toDelete.author?.fullName ?? 'otro usuario'}. No se puede deshacer.` : 'Se eliminará tu comentario. No se puede deshacer.'}
        confirmLabel="Eliminar"
        tone="danger"
        onConfirm={remove}
        onClose={() => setToDelete(null)}
      />
    </Card>
  );
}
