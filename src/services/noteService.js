import api from './api.js';
import { pickList, unwrap } from '../utils/helpers.js';

export function normalizeNote(n = {}) {
  const status = String(n.status ?? '');
  const resolved = Boolean(n.resolvedAt) || status.toLowerCase() === 'resolved';
  return {
    ...n,
    id: n._id ?? n.id,
    title: n.title ?? '',
    content: n.description ?? n.content ?? '',
    description: n.description ?? n.content ?? '',
    reminderDate: n.reminderDate ?? '',
    resolved,
    status: resolved ? 'Resolved' : 'Pending',
  };
}

const noteService = {
  async list(studentId) {
    const payload = unwrap(await api.get(`/students/${studentId}/notes`));
    return pickList(payload, ['notes']).map(normalizeNote);
  },

  async create(studentId, { title, content, description, reminderDate }) {
    return unwrap(
      await api.post(`/students/${studentId}/notes`, {
        title,
        description: description ?? content ?? '',
        reminderDate: reminderDate || null,
      }),
    );
  },

  async update(studentId, noteId, { title, content, description, reminderDate }) {
    return unwrap(
      await api.put(`/students/${studentId}/notes/${noteId}`, {
        title,
        description: description ?? content ?? '',
        reminderDate: reminderDate || null,
      }),
    );
  },

  async resolve(studentId, noteId) {
    return unwrap(await api.patch(`/students/${studentId}/notes/${noteId}/resolve`));
  },

  async remove(studentId, noteId) {
    return unwrap(await api.delete(`/students/${studentId}/notes/${noteId}`));
  },
};

export default noteService;

