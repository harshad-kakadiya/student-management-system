import { useRef, useState } from 'react';
import { BookOpen, Check, GripVertical, Pencil, Plus, Trash2, X } from 'lucide-react';
import settingsService from '../../services/settingsService.js';
import { useStandards } from '../../context/StandardsContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { ConfirmDialog } from '../common/Modal.jsx';
import { ErrorState, LoadingState, Spinner } from '../common/States.jsx';
import { formatStandard, getErrorMessage } from '../../utils/helpers.js';

export default function StandardsTab() {
  const toast = useToast();
  const { standards, loading, error, reload, setStandards } = useStandards();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState('');
  const [toRemove, setToRemove] = useState(null);
  const [editing, setEditing] = useState(null); // original code being edited
  const [editValue, setEditValue] = useState('');
  const [dragIndex, setDragIndex] = useState(null);
  const [overIndex, setOverIndex] = useState(null);
  const dragIndexRef = useRef(null);

  const applyList = (list) => {
    if (Array.isArray(list) && list.length) setStandards(list);
  };

  const looksDuplicate = (raw, except = '') => {
    const needle = raw.replace(/^std\.?\s*/i, '').trim().toUpperCase();
    return standards.some((s) => {
      if (except && s.toUpperCase() === except.toUpperCase()) return false;
      return s.toUpperCase() === needle || s.replace(/\s+/g, ' ').toUpperCase() === needle;
    });
  };

  const add = async (e) => {
    e.preventDefault();
    const raw = code.trim();
    if (!raw || busy) return;
    if (looksDuplicate(raw)) {
      toast.error(`${formatStandard(raw)} is already in the list. Use a different name.`);
      return;
    }
    setBusy('add');
    try {
      applyList(await settingsService.addStandard(raw));
      setCode('');
      toast.success(`${formatStandard(raw)} added. Set its fee in Fee Master.`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not add the standard.'));
    } finally {
      setBusy('');
    }
  };

  const startEdit = (std) => {
    if (busy) return;
    setEditing(std);
    setEditValue(std);
  };

  const cancelEdit = () => {
    setEditing(null);
    setEditValue('');
  };

  const saveEdit = async () => {
    if (!editing || busy) return;
    const next = editValue.trim();
    if (!next) {
      toast.error('Enter a standard name.');
      return;
    }
    if (looksDuplicate(next, editing)) {
      toast.error(`${formatStandard(next)} is already in the list. Use a different name.`);
      return;
    }
    setBusy('edit');
    try {
      applyList(await settingsService.renameStandard(editing, next));
      toast.success(`Renamed to ${formatStandard(next)}.`);
      cancelEdit();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not rename the standard.'));
    } finally {
      setBusy('');
    }
  };

  const persistOrder = async (next) => {
    setBusy('reorder');
    try {
      applyList(await settingsService.reorderStandards(next));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not reorder standards.'));
      await reload();
    } finally {
      setBusy('');
    }
  };

  const onDragStart = (index) => (e) => {
    if (busy || editing) {
      e.preventDefault();
      return;
    }
    dragIndexRef.current = index;
    setDragIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  };

  const onDragOver = (index) => (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (overIndex !== index) setOverIndex(index);
  };

  const onDrop = (index) => async (e) => {
    e.preventDefault();
    const from = dragIndexRef.current;
    setDragIndex(null);
    setOverIndex(null);
    dragIndexRef.current = null;
    if (from === null || from === index || busy) return;
    const next = [...standards];
    const [item] = next.splice(from, 1);
    next.splice(index, 0, item);
    setStandards(next);
    await persistOrder(next);
  };

  const onDragEnd = () => {
    setDragIndex(null);
    setOverIndex(null);
    dragIndexRef.current = null;
  };

  const remove = async () => {
    if (!toRemove || busy) return;
    setBusy('remove');
    try {
      applyList(await settingsService.removeStandard(toRemove));
      toast.success(`${formatStandard(toRemove)} removed.`);
      setToRemove(null);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not remove the standard.'));
    } finally {
      setBusy('');
    }
  };

  if (loading && !standards.length) return <LoadingState label="Loading standards…" />;
  if (error && !standards.length) return <ErrorState message={error} onRetry={reload} />;

  return (
    <div className="space-y-5">
      <div className="card overflow-hidden p-0">
        <div className="flex items-center gap-3 border-b border-line px-5 py-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy/5 text-navy">
            <BookOpen className="h-5 w-5" />
          </span>
          <h3 className="text-sm font-bold text-ink">Standards (Std)</h3>
        </div>

        <div className="px-5 py-4">
          <form onSubmit={add} className="flex flex-wrap gap-2">
            <input
              type="text"
              className="input min-w-[12rem] flex-1"
              placeholder="e.g. 9 or 4 E"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              maxLength={32}
              aria-label="New standard name"
              disabled={!!busy}
            />
            <button type="submit" className="btn-primary" disabled={!code.trim() || !!busy}>
              {busy === 'add' ? <Spinner className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              Add
            </button>
          </form>
        </div>

        <ul className="border-t border-line" aria-label="Standards list">
          {standards.map((std, index) => {
            const isEditing = editing === std;
            const isDragging = dragIndex === index;
            const isOver = overIndex === index && dragIndex !== null && dragIndex !== index;

            return (
              <li
                key={std}
                draggable={!busy && !editing}
                onDragStart={onDragStart(index)}
                onDragOver={onDragOver(index)}
                onDrop={onDrop(index)}
                onDragEnd={onDragEnd}
                className={`group flex items-center gap-2 border-b border-line px-3 py-2.5 last:border-b-0 transition ${
                  isDragging ? 'bg-navy/[0.04] opacity-60' : isOver ? 'bg-gold-soft/40' : 'bg-white hover:bg-canvas/70'
                } ${busy || editing ? '' : 'cursor-grab active:cursor-grabbing'}`}
              >
                <span
                  className="flex h-8 w-7 shrink-0 items-center justify-center text-slate-400"
                  title="Drag to reorder"
                  aria-hidden
                >
                  <GripVertical className="h-4 w-4" />
                </span>
                <span className="w-7 shrink-0 text-center text-xs font-semibold tabular-nums text-ink-muted">
                  {index + 1}
                </span>

                {isEditing ? (
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                    <input
                      type="text"
                      className="input h-9 min-w-[8rem] flex-1"
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      maxLength={32}
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          saveEdit();
                        }
                        if (e.key === 'Escape') cancelEdit();
                      }}
                      aria-label="Edit standard name"
                    />
                    <button
                      type="button"
                      className="icon-btn hover:bg-emerald-50 hover:text-emerald-700"
                      title="Save"
                      aria-label="Save name"
                      disabled={!!busy}
                      onClick={saveEdit}
                    >
                      {busy === 'edit' ? <Spinner className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      title="Cancel"
                      aria-label="Cancel edit"
                      disabled={!!busy}
                      onClick={cancelEdit}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-ink">{formatStandard(std)}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        className="icon-btn"
                        title="Edit"
                        aria-label={`Edit ${formatStandard(std)}`}
                        disabled={!!busy}
                        onClick={() => startEdit(std)}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        className="icon-btn hover:bg-red-50 hover:text-red-600"
                        title="Remove"
                        aria-label={`Remove ${formatStandard(std)}`}
                        disabled={standards.length <= 1 || !!busy}
                        onClick={() => setToRemove(std)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <ConfirmDialog
        open={Boolean(toRemove)}
        busy={busy === 'remove'}
        danger
        title={`Remove ${formatStandard(toRemove)}?`}
        message="Only allowed when no student uses this standard. Fee Master will drop its row too."
        confirmLabel="Remove"
        onConfirm={remove}
        onCancel={() => setToRemove(null)}
      />
    </div>
  );
}
