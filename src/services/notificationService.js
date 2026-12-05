import api from './api.js';
import { pickList, unwrap } from '../utils/helpers.js';

export function normalizeNotification(n = {}) {
  const student = n.student && typeof n.student === 'object' ? n.student : {};
  const studentId =
    student._id ?? student.id ?? n.studentId ?? (typeof n.student === 'string' ? n.student : undefined);
  const first = student.firstName ?? n.firstName ?? '';
  const sur = student.surname ?? n.surname ?? '';
  const full = student.fullName || `${first} ${sur}`.trim();
  return {
    ...n,
    id: n._id ?? n.id ?? n.noteId,
    noteId: n.noteId ?? n._id ?? n.id,
    studentId,
    studentName: n.studentName ?? (full || 'Student'),
    standard: student.standard ?? n.standard ?? '',
    title: n.title ?? '',
    content: n.description ?? n.content ?? '',
    description: n.description ?? n.content ?? '',
    reminderDate: n.reminderDate ?? '',
  };
}

const notificationService = {
  async list() {
    const payload = unwrap(await api.get('/notifications')) || {};
    const notifications = pickList(payload, ['notifications']).map(normalizeNotification);
    const count = Number(payload.count ?? notifications.length) || 0;
    return { notifications, count };
  },
};

export default notificationService;
