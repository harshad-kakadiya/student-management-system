import api from './api.js';
import { unwrap } from '../utils/helpers.js';

const feeService = {
  /** GET /api/fees/move/preview?type=sem|promote&standards=5,6 — dry run, nothing is changed. */
  async previewMove(type, standards) {
    const res = await api.get('/fees/move/preview', { params: { type, standards: standards.join(',') } });
    return unwrap(res);
  },

  /** POST /api/fees/move — moves students; `carryPending` decides whether students with a pending fee move too. */
  async executeMove(type, standards, carryPending, studentIds) {
    const res = await api.post('/fees/move', { type, standards, carryPending: Boolean(carryPending), studentIds });
    return unwrap(res);
  },

  /** GET /api/fees/audit — read-only integrity check of every fee figure. */
  async audit() {
    return unwrap(await api.get('/fees/audit'));
  },
};

export default feeService;
