import api from './api.js';
import { pickList, unwrap } from '../utils/helpers.js';

const paymentService = {
  async list(studentId) {
    const payload = unwrap(await api.get(`/students/${studentId}/payments`));
    const currentKey = payload?.currentTermKey || '';
    return pickList(payload, ['payments']).map((p) => ({
      ...p,
      id: p._id ?? p.id,
      // Payments of finished semesters are frozen history; only the current term's are editable.
      current: !p.termKey || !currentKey || p.termKey === currentKey,
      amount: Number(p.amount) || 0,
      mode: p.mode ?? p.paymentMode ?? '',
      date: p.date ?? p.paymentDate ?? p.createdAt,
      remarks: p.remarks ?? '',
    }));
  },

  async add(studentId, { amount, date, mode, remarks }) {
    return unwrap(
      await api.post(`/students/${studentId}/payments`, {
        amount: Number(amount),
        paymentDate: date,
        paymentMode: mode,
        remarks,
      }),
    );
  },

  async update(studentId, paymentId, { amount, date, mode, remarks }) {
    return unwrap(
      await api.put(`/students/${studentId}/payments/${paymentId}`, {
        amount: Number(amount),
        paymentDate: date,
        paymentMode: mode,
        remarks,
      }),
    );
  },

  async remove(studentId, paymentId) {
    return unwrap(await api.delete(`/students/${studentId}/payments/${paymentId}`));
  },
};

export default paymentService;
