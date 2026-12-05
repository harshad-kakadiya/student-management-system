import api from './api.js';
import { unwrap } from '../utils/helpers.js';

const settingsService = {
  /** GET /api/settings/branding -> { instituteName, logoUrl } */
  async getBranding() {
    const res = await api.get('/settings/branding');
    const data = unwrap(res) || {};
    return data.branding ?? data;
  },

  /** PUT /api/settings/branding (multipart: instituteName, logo file, removeLogo) */
  async updateBranding({ instituteName, logoFile, removeLogo }) {
    const form = new FormData();
    if (instituteName !== undefined) form.append('instituteName', instituteName);
    if (logoFile) form.append('logo', logoFile);
    if (removeLogo) form.append('removeLogo', 'true');
    const res = await api.put('/settings/branding', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    const data = unwrap(res) || {};
    return data.branding ?? data;
  },

  /** GET /api/settings/fee-master -> { academicYear, fees: [{ standard, sem1, sem2 }] } (null = not set) */
  async getFeeMaster() {
    const data = unwrap(await api.get('/settings/fee-master')) || {};
    return data.feeMaster ?? data;
  },

  /** PUT /api/settings/fee-master */
  async updateFeeMaster({ academicYear, fees }) {
    const data = unwrap(await api.put('/settings/fee-master', { academicYear, fees })) || {};
    return data.feeMaster ?? data;
  },
};

export default settingsService;
