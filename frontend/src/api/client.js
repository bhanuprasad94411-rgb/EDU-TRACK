import axios from 'axios';

const DEFAULT_PROD_API = 'https://edu-track-backend-eh4k.onrender.com/api';
const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const normalizedApiUrl = rawApiUrl
  ? rawApiUrl.endsWith('/api')
    ? rawApiUrl
    : `${rawApiUrl}/api`
  : '';
const baseURL = normalizedApiUrl || (import.meta.env.PROD ? DEFAULT_PROD_API : '/api');

const api = axios.create({
  baseURL,
  timeout: 45000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('edutrack_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !window.location.pathname.includes('/login')) {
      localStorage.removeItem('edutrack_token');
      localStorage.removeItem('edutrack_user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export const getErrorMessage = (err, fallback = 'Something went wrong. Please try again.') =>
  err?.response?.data?.message || err?.message || fallback;

export const API_ORIGIN = baseURL.startsWith('http')
  ? baseURL.replace(/\/api\/?$/, '')
  : '';

export default api;
