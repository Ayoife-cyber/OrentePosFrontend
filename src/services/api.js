import axios from 'axios';

// In production (Vercel), route API calls through the same-origin /api rewrite in vercel.json
// so mobile browsers (iOS Safari ITP & strict Android browsers) treat auth cookies as first-party.
const baseURL = import.meta.env.PROD
  ? '/api'
  : (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');

const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    'x-requested-with': 'pos-app',
  },
  timeout: 60000,
});

let onUnauthorized = null;

export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

const AUTH_SKIP_PATHS = ['/auth/me', '/auth/login', '/auth/setup', '/auth/setup-status', '/auth/logout', '/public/'];

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = error?.config?.url || '';
    const isAuthCheck = AUTH_SKIP_PATHS.some((p) => url.includes(p));

    if (status === 401 && !isAuthCheck && typeof onUnauthorized === 'function') {
      onUnauthorized(error?.response?.data?.message);
    }
    return Promise.reject(error);
  }
);

export function getErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (!err) return fallback;
  const serverMsg = err?.response?.data?.message;
  if (serverMsg) return serverMsg;
  if (err.code === 'ERR_NETWORK') return 'Unable to reach the POS server. Check that the backend is running.';
  if (err.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
  return err.message || fallback;
}

export default api;
