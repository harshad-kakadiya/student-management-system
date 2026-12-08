import api from './api.js';
import { normalizeStudent, pickList, unwrap } from '../utils/helpers.js';

const studentService = {
  /**
   * GET /api/students?search=&standard=&feeStatus=&sem=&batchName=&sortBy=&sortDir=&page=&limit=
   * Accepts `{ students|data, pagination|total... }` shapes.
   */
  async list({
    search,
    standard,
    standards,
    feeStatus,
    sem,
    batchName,
    sortBy,
    sortDir,
    status,
    page = 1,
    limit = 10,
  } = {}) {
    const params = { page, limit };
    if (search) params.search = search;
    if (standard) params.standard = standard;
    if (standards?.length) params.standards = Array.isArray(standards) ? standards.join(',') : standards;
    if (feeStatus) params.feeStatus = feeStatus;
    if (sem) params.sem = sem;
    if (batchName) params.batchName = batchName;
    if (sortBy) params.sortBy = sortBy;
    if (sortDir) params.sortDir = sortDir;
    if (status) params.status = status; // 'left' -> archived students
    const res = await api.get('/students', { params });
    const body = res.data || {};
    const payload = unwrap(res);
    const students = pickList(payload, ['students']).map(normalizeStudent);
    const pg = body.pagination ?? payload?.pagination ?? {};
    const total = Number(pg.total ?? body.total ?? payload?.total ?? students.length);
    const totalPages = Number(pg.totalPages ?? pg.pages ?? body.totalPages ?? Math.max(1, Math.ceil(total / limit)));
    return { students, total, page: Number(pg.page ?? page), totalPages: totalPages || 1, limit };
  },

  /** GET /api/students/:id -> student (may include `formData`, fees, etc.) */
  async get(id) {
    const data = unwrap(await api.get(`/students/${id}`)) || {};
    return normalizeStudent(data.student ?? data);
  },

  /** POST /api/students  (multipart/form-data) */
  async create(formData) {
    return unwrap(await api.post('/students', formData));
  },

  /** PUT /api/students/:id  (multipart/form-data) */
  async update(id, formData) {
    return unwrap(await api.put(`/students/${id}`, formData));
  },

  /** PATCH /api/students/:id/archive — student left; hidden from Students, kept in Former Students */
  async archive(id, { leftAt, reason } = {}) {
    return unwrap(await api.patch(`/students/${id}/archive`, { leftAt: leftAt || undefined, reason: reason || '' }));
  },

  /** PATCH /api/students/:id/restore */
  async restore(id) {
    return unwrap(await api.patch(`/students/${id}/restore`));
  },

  /** DELETE /api/students/:id */
  async remove(id) {
    return unwrap(await api.delete(`/students/${id}`));
  },
};

export default studentService;

