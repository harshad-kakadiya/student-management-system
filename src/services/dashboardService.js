import api from './api.js';
import { pickList, unwrap } from '../utils/helpers.js';

const dashboardService = {
  /** GET /api/dashboard/stats */
  async getStats() {
    const data = unwrap(await api.get('/dashboard/stats')) || {};
    return {
      totalStudents: Number(data.totalStudents ?? 0),
      totalExpectedFees: Number(data.totalExpectedFees ?? data.totalFees ?? data.expectedFees ?? 0),
      totalCollectedFees: Number(data.totalCollectedFees ?? data.collectedFees ?? 0),
      totalPendingFees: Number(data.totalPendingFees ?? data.pendingFees ?? 0),
    };
  },

  /** GET /api/dashboard/standards -> [{ standard, studentCount, ... }] */
  async getStandards() {
    const list = pickList(unwrap(await api.get('/dashboard/standards')), ['standards']);
    return list.map((s) => ({
      ...s,
      standard: s.standard ?? s._id ?? s.name,
      studentCount: Number(s.studentCount ?? s.totalStudents ?? s.count ?? 0),
      expectedFees: Number(s.expectedFees ?? s.totalExpectedFees ?? s.totalFees ?? 0),
      collectedFees: Number(s.collectedFees ?? s.totalCollectedFees ?? 0),
      pendingFees: Number(s.pendingFees ?? s.totalPendingFees ?? 0),
    }));
  },

  /** GET /api/dashboard/years -> [{ academicYear, count }] */
  async getYears() {
    const list = pickList(unwrap(await api.get('/dashboard/years')), ['years', 'data']);
    return list
      .map((y) => ({
        academicYear: String(y.academicYear ?? y.year ?? y._id ?? ''),
        count: Number(y.count ?? y.studentCount ?? 0),
      }))
      .filter((y) => y.academicYear)
      .sort((a, b) => a.academicYear.localeCompare(b.academicYear));
  },

  /** GET /api/dashboard/year-standards -> [{ academicYear, standard, count }] */
  async getYearStandards() {
    const list = pickList(unwrap(await api.get('/dashboard/year-standards')), ['yearStandards', 'data']);
    return list
      .map((r) => ({
        academicYear: String(r.academicYear ?? r.year ?? ''),
        standard: String(r.standard ?? r.std ?? ''),
        count: Number(r.count ?? r.studentCount ?? 0),
      }))
      .filter((r) => r.academicYear && r.standard);
  },
};

export default dashboardService;
