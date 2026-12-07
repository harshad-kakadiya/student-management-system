import api, { clearToken, setToken } from './api.js';
import { unwrap } from '../utils/helpers.js';

const authService = {
  /** POST /api/auth/login -> { token, admin|user } */
  async login({ email, password }) {
    const res = await api.post('/auth/login', { email, password });
    const data = unwrap(res) || {};
    const body = res.data || {};
    const token = data.token ?? body.token;
    if (!token) throw new Error('Login response did not include a token.');
    setToken(token);
    const user = data.admin ?? data.user ?? body.admin ?? body.user ?? null;
    return { token, user };
  },

  /** GET /api/auth/me */
  async me() {
    const res = await api.get('/auth/me');
    const data = unwrap(res) || {};
    return data.admin ?? data.user ?? data;
  },

  /** PUT /api/auth/profile — change password (existing backend) */
  async changePassword({ currentPassword, newPassword }) {
    const res = await api.put('/auth/profile', { currentPassword, newPassword });
    const data = unwrap(res) || {};
    return data.admin ?? data.user ?? data;
  },

  logout() {
    clearToken();
  },
};

export default authService;
