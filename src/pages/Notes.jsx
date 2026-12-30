import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Eye, NotebookPen, Pencil, Plus, RotateCcw, Search, SearchX, Trash2 } from 'lucide-react';
import generalNoteService from '../services/generalNoteService.js';
import useFetch from '../hooks/useFetch.js';
import { useConfirm } from '../context/ConfirmContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import PageHeader, { Page } from '../components/common/PageHeader.jsx';
import Pagination from '../components/common/Pagination.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/common/States.jsx';
import { GeneralNoteBadge, GeneralNoteFormModal, GeneralNoteViewModal } from '../components/notes/GeneralNoteModals.jsx';
import { formatDate, getErrorMessage } from '../utils/helpers.js';

const LIMIT = 12;

function NoteCard({ note, busy, onView, onEdit, onDelete, onToggle }) {
  const done = note.status === 'Completed';
  const toggleLabel = done ? 'Mark pending' : 'Mark completed';
  return (
    <article className="card-lux flex flex-col p-4 transition duration-300 hover:border-gold-line hover:shadow-pop">
      <div className="flex items-start justify-between gap-2">
        <h2 className="min-w-0 text-base font-semibold leading-snug text-ink">
          <button type="button" className="line-clamp-2 break-words text-left hover:text-gold-dark" onClick={() => onView(note)}>
            {note.title}
          </button>
        </h2>
        <GeneralNoteBadge status={note.status} />
      </div>
      <p className="mt-2 line-clamp-3 whitespace-pre-line break-words text-sm text-ink-muted">
        {note.description || 'No description'}
      </p>
      <div className="mt-auto pt-4">
        <div className="flex flex-wrap items-center justify-between gap-1 border-t border-line/80 pt-3">
          <span className="text-xs text-ink-muted">{formatDate(note.createdAt)}</span>
          <div className="ml-auto flex items-center">
            <button
              type="button"
              className={`icon-btn ${done ? '' : 'hover:bg-emerald-50 hover:text-emerald-700'}`}
              title={toggleLabel}
              aria-label={`${toggleLabel}: ${note.title}`}
              disabled={busy}
              onClick={() => onToggle(note)}
            >
              {done ? <RotateCcw className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
            </button>
            <button type="button" className="icon-btn" title="View" aria-label={`View ${note.title}`} onClick={() => onView(note)}>
              <Eye className="h-4 w-4" />
            </button>
            <button type="button" className="icon-btn" title="Edit" aria-label={`Edit ${note.title}`} onClick={() => onEdit(note)}>
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="icon-btn hover:bg-red-50 hover:text-red-600"
              title="Delete"
              aria-label={`Delete ${note.title}`}
              onClick={() => onDelete(note)}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export default function Notes() {
  const confirm = useConfirm();
  const toast = useToast();
  const { data, setData, error, reload } = useFetch(() => generalNoteService.list(), []);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(null); // { note } while adding or editing
  const [viewId, setViewId] = useState(null);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => setPage(1), [filter, search]);

  const notes = useMemo(() => data || [], [data]);
  const completed = notes.filter((n) => n.status === 'Completed').length;
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter(
      (n) =>
        (filter === 'all' || n.status === filter) &&
        (!q || n.title.toLowerCase().includes(q) || n.description.toLowerCase().includes(q)),
    );
  }, [notes, filter, search]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / LIMIT));
  const current = Math.min(page, totalPages);
  const visible = filtered.slice((current - 1) * LIMIT, current * LIMIT);
  const viewing = notes.find((n) => n.id === viewId);

  const replace = (saved) => setData((list) => list.map((n) => (n.id === saved.id ? saved : n)));
  const drop = (id) => {
    setData((list) => list.filter((n) => n.id !== id));
    setViewId((v) => (v === id ? null : v));
  };
  const fail = (err, id) => {
    toast.error(getErrorMessage(err));
    if (err?.response?.status === 404) drop(id);
  };

  const add = () => setForm({ note: null });
  const edit = (note) => setForm({ note });

  const onSaved = (saved, edited) => {
    if (edited) replace(saved);
    else {
      setData((list) => [saved, ...(list || [])]);
      setPage(1);
      setSearch('');
      if (filter !== 'all' && filter !== saved.status) setFilter('all');
    }
    setForm(null);
    toast.success(edited ? 'Note updated' : 'Note added');
  };

  const toggle = async (note) => {
    setBusyId(note.id);
    try {
      const status = note.status === 'Completed' ? 'Pending' : 'Completed';
      replace(await generalNoteService.update(note.id, { status }));
      toast.success(`Note marked ${status.toLowerCase()}`);
    } catch (err) {
      fail(err, note.id);
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (note) => {
    const ok = await confirm({
      title: 'Delete note?',
      message: `"${note.title}" will be permanently deleted.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await generalNoteService.remove(note.id);
      drop(note.id);
      toast.success('Note deleted');
    } catch (err) {
      fail(err, note.id);
    }
  };

  const addButton = (
    <button type="button" className="btn-primary" onClick={add} disabled={!data}>
      <Plus className="h-4 w-4" /> Add note
    </button>
  );

  return (
    <Page>
      <PageHeader title="Notes" actions={addButton} />

      {error ? (
        <div className="card">
          <ErrorState message={error} onRetry={reload} />
        </div>
      ) : !data ? (
        <LoadingState label="Loading notes…" />
      ) : !notes.length ? (
        <div className="card">
          <EmptyState icon={NotebookPen} title="No notes yet" action={addButton} />
        </div>
      ) : (
        <>
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:border-b sm:border-line">
            <div className="min-w-0 flex-1 overflow-x-auto overflow-y-hidden border-b border-line sm:border-b-0" role="tablist" aria-label="Filter notes">
              <div className="flex min-w-max gap-1">
                {[
                  ['all', 'All', notes.length],
                  ['Pending', 'Pending', notes.length - completed],
                  ['Completed', 'Completed', completed],
                ].map(([key, label, count]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={filter === key}
                    onClick={() => setFilter(key)}
                    className={`relative px-3 py-3 text-sm font-semibold transition sm:px-4 ${
                      filter === key ? 'text-ink' : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {label} <span className="ml-0.5 text-xs tabular-nums text-ink-muted">({count})</span>
                    {filter === key && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-gold" />}
                  </button>
                ))}
              </div>
            </div>
            <div className="relative w-full sm:mb-2 sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                className="input pl-9"
                placeholder="Search notes…"
                aria-label="Search notes"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {!filtered.length ? (
            <div className="card">
              <EmptyState
                icon={SearchX}
                title={search.trim() ? 'No notes match your search' : `No ${filter.toLowerCase()} notes`}
              />
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {visible.map((n) => (
                  <NoteCard
                    key={n.id}
                    note={n}
                    busy={busyId === n.id}
                    onView={(x) => setViewId(x.id)}
                    onEdit={edit}
                    onDelete={remove}
                    onToggle={toggle}
                  />
                ))}
              </div>
              {totalPages > 1 && (
                <div className="card mt-5 overflow-hidden">
                  <Pagination page={current} totalPages={totalPages} total={filtered.length} limit={LIMIT} onChange={setPage} />
                </div>
              )}
            </>
          )}
        </>
      )}

      {viewing && !form && (
        <GeneralNoteViewModal
          note={viewing}
          busy={busyId === viewing.id}
          onClose={() => setViewId(null)}
          onEdit={edit}
          onDelete={remove}
          onToggle={toggle}
        />
      )}
      {form && <GeneralNoteFormModal note={form.note} onClose={() => setForm(null)} onSaved={onSaved} />}
    </Page>
  );
}
