import { useEffect, useRef, useState } from 'react';
import { BellRing, CheckCircle2, NotebookPen, Pencil, Plus, Trash2 } from 'lucide-react';
import noteService from '../../services/noteService.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useNotifications } from '../../context/NotificationContext.jsx';
import { NoteStatusBadge } from '../common/Badges.jsx';
import { ConfirmDialog } from '../common/Modal.jsx';
import { EmptyState, ErrorState, LoadingState, Spinner } from '../common/States.jsx';
import NoteModal from './NoteModal.jsx';
import { formatDate, getErrorMessage } from '../../utils/helpers.js';

export default function NotesPanel({ studentId, highlightId }) {
  const toast = useToast();
  const { refresh: refreshNotifications } = useNotifications();
  const { data: notes, loading, error, reload } = useFetch(() => noteService.list(studentId), [studentId]);
  const [modal, setModal] = useState({ open: false, note: null });
  const [resolvingId, setResolvingId] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const highlightRef = useRef(null);
  const [activeHighlight, setActiveHighlight] = useState(highlightId);

  useEffect(() => setActiveHighlight(highlightId), [highlightId]);

  // Scroll highlighted note into view and fade the highlight after a few seconds
  useEffect(() => {
    if (!activeHighlight || !notes) return undefined;
    highlightRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const t = setTimeout(() => setActiveHighlight(null), 6000);
    return () => clearTimeout(t);
  }, [activeHighlight, notes]);

  const resolve = async (note) => {
    setResolvingId(note.id);
    try {
      await noteService.resolve(studentId, note.id);
      toast.success('Note marked as resolved.');
      await reload();
      refreshNotifications();
    } catch (e) {
      toast.error(getErrorMessage(e, 'Could not resolve the note.'));
    } finally {
      setResolvingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await noteService.remove(studentId, toDelete.id);
      toast.success('Note deleted.');
      setToDelete(null);
      await reload();
      refreshNotifications();
    } catch (e) {
      toast.error(getErrorMessage(e, 'Could not delete the note.'));
    } finally {
      setDeleting(false);
    }
  };

  const saved = async (message) => {
    setModal({ open: false, note: null });
    toast.success(message);
    await reload();
    refreshNotifications();
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-ink">Notes & reminders</h3>
          <p className="text-xs text-ink-muted">Follow-ups for this student.</p>
        </div>
        <button type="button" className="btn-primary btn-sm" onClick={() => setModal({ open: true, note: null })}>
          <Plus className="h-4 w-4" /> Add note
        </button>
      </div>

      {loading && !notes ? (
        <div className="card"><LoadingState label="Loading notes…" className="py-10" /></div>
      ) : error ? (
        <div className="card"><ErrorState message={error} onRetry={reload} /></div>
      ) : !notes?.length ? (
        <div className="card">
          <EmptyState
            icon={NotebookPen}
            title="No notes yet"
            description="Add a note or set a reminder for this student."
            action={
              <button type="button" className="btn-secondary btn-sm" onClick={() => setModal({ open: true, note: null })}>
                <Plus className="h-4 w-4" /> Add note
              </button>
            }
          />
        </div>
      ) : (
        <ul className="space-y-3">
          {notes.map((n) => {
            const highlighted = activeHighlight && String(n.id) === String(activeHighlight);
            return (
              <li
                key={n.id}
                ref={highlighted ? highlightRef : null}
                className={`card p-4 transition-all duration-500 ${
                  highlighted ? 'border-gold bg-gold-soft/60 ring-2 ring-gold/50' : ''
                } ${n.resolved ? 'opacity-80' : ''}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {n.title && <p className="text-sm font-bold text-ink">{n.title}</p>}
                      <NoteStatusBadge resolved={n.resolved} />
                    </div>
                    <p className={`mt-1.5 whitespace-pre-wrap text-sm leading-relaxed ${n.resolved ? 'text-ink-muted' : 'text-ink'}`}>
                      {n.content}
                    </p>
                    <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                      {n.reminderDate && (
                        <span className="inline-flex items-center gap-1">
                          <BellRing className="h-3.5 w-3.5" /> Reminder {formatDate(n.reminderDate)}
                        </span>
                      )}
                      {n.createdAt && <span>Added {formatDate(n.createdAt)}</span>}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button type="button" className="btn-ghost btn-sm" onClick={() => setModal({ open: true, note: n })}>
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                    {!n.resolved && (
                      <button type="button" className="btn-secondary btn-sm" disabled={resolvingId === n.id} onClick={() => resolve(n)}>
                        {resolvingId === n.id ? <Spinner className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                        Resolve
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-btn hover:bg-red-50 hover:text-red-600"
                      title="Delete note"
                      aria-label="Delete note"
                      onClick={() => setToDelete(n)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        danger
        busy={deleting}
        title="Delete note?"
        message={`This will permanently remove "${toDelete?.title || 'this note'}" and its reminder. This cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />

      <NoteModal
        open={modal.open}
        note={modal.note}
        studentId={studentId}
        onClose={() => setModal({ open: false, note: null })}
        onSaved={saved}
      />
    </div>
  );
}

