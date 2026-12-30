import api from './api.js';
import { unwrap } from '../utils/helpers.js';

const clean = (params = {}) => Object.fromEntries(Object.entries(params).filter(([, v]) => v));

const attendanceService = {
  /** Cards for one day (defaults to today on the server). */
  async groups(date) {
    return unwrap(await api.get('/attendance/groups', { params: clean({ date }) }));
  },
  /** Saved sheet, or a new one with every student Present. */
  async sheet({ date, standard, batch }) {
    return unwrap(await api.get('/attendance/sheet', { params: { date, standard, batch } }));
  },
  async submit({ date, standard, batch, entries }) {
    return unwrap(await api.post('/attendance', { date, standard, batch, entries }));
  },
  async update(id, { revision, entries }) {
    return unwrap(await api.put(`/attendance/${id}`, { revision, entries }));
  },
  /** Register of one standard + batch; the server picks a group when none (or an unknown one) is given. */
  async register({ month, standard, batch }) {
    return unwrap(await api.get('/attendance/register', { params: clean({ month, standard, batch }) }));
  },
};

export default attendanceService;
