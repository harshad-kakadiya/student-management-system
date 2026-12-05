import axios from 'axios';

export const TOKEN_KEY = 'sms_token';
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
/** Origin of the API server (used to resolve uploaded file paths like /uploads/x.jpg). */
export const API_ORIGIN = API_URL.replace(/\/api\/?$/, '');

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

const api = axios.create({
  baseURL: API_URL,
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const isLoginCall = error.config?.url?.includes('/auth/login');
    if (status === 401 && !isLoginCall) {
      clearToken();
      if (!window.location.pathname.startsWith('/login')) {
        window.location.replace('/login');
      }
    }
    return Promise.reject(error);
  },
);

export default api;
