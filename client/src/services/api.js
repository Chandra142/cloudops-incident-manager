import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

// In-memory CSRF token bound to the HttpOnly JWT session cookie (never stored in localStorage)
let csrfToken = null;
let onUnauthorizedCallback = null;

export function setCsrfToken(token) {
  csrfToken = token || null;
}

export function clearCsrfToken() {
  csrfToken = null;
}

export function setUnauthorizedHandler(callback) {
  onUnauthorizedCallback = callback;
}

export const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

const MUTATING_METHODS = new Set(['post', 'put', 'patch', 'delete']);

api.interceptors.request.use((config) => {
  const method = config.method?.toLowerCase();
  if (csrfToken && MUTATING_METHODS.has(method)) {
    config.headers['X-CSRF-Token'] = csrfToken;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = error?.config?.url || '';
    const isAuthCheck =
      url.includes('/auth/login') || url.includes('/auth/register') || url.includes('/auth/me');

    if (status === 401 && !isAuthCheck && onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
    return Promise.reject(error);
  }
);
