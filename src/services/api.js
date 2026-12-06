import axios from 'axios';
import { queryClient } from '../lib/queryClient';

// Auth is session-based: the backend issues a server-side 30-minute session
// cookie (HttpOnly) and a readable `csrftoken` cookie. No JWTs are stored or
// sent — we only forward cookies (withCredentials) and the CSRF token header.

const baseURL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
let csrfTokenInMemory = null;
let csrfGeneration = 0;
let csrfRotationGeneration = 0;
let staleCookieToken = null;

function getCookie(name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp('(?:^|;\\s*)' + escaped + '=([^;]*)'));
  return match ? decodeURIComponent(match[1]) : null;
}

function activeCsrfToken() {
  const cookieToken = getCookie('csrftoken');
  if (cookieToken && cookieToken !== staleCookieToken) {
    return cookieToken;
  }
  return csrfTokenInMemory || cookieToken;
}

function updateCsrfFromResponse(response) {
  const nextToken = response?.headers?.['x-csrftoken'];
  if (!nextToken) return;
  const isRotated = response?.headers?.['x-csrftoken-rotated'] === '1';
  if (isRotated) {
    const reqRotGen = response.config?._csrfRotationGeneration ?? csrfRotationGeneration;
    if (reqRotGen < csrfRotationGeneration) return;
    const cookieToken = getCookie('csrftoken');
    if (cookieToken && cookieToken !== nextToken) {
      staleCookieToken = cookieToken;
    } else if (cookieToken === nextToken) {
      staleCookieToken = null;
    }
    csrfTokenInMemory = nextToken;
    csrfGeneration += 1;
    csrfRotationGeneration += 1;
    return;
  }
  const reqGeneration = response.config?._csrfGeneration ?? csrfGeneration;
  if (reqGeneration < csrfGeneration) return;
  if (nextToken !== csrfTokenInMemory) {
    csrfTokenInMemory = nextToken;
    csrfGeneration += 1;
  }
}

const api = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  config._csrfGeneration = csrfGeneration;
  config._csrfRotationGeneration = csrfRotationGeneration;
  const method = (config.method || 'get').toLowerCase();
  // CSRF is only enforced for unsafe methods (POST/PUT/PATCH/DELETE).
  if (method !== 'get' && method !== 'head' && method !== 'options') {
    const csrfToken = activeCsrfToken();
    if (csrfToken) {
      config.headers['X-CSRFToken'] = csrfToken;
    }
  }
  return config;
});

api.interceptors.response.use(
  (res) => {
    updateCsrfFromResponse(res);
    const method = (res.config?.method || 'get').toLowerCase();
    // Automatically invalidate TanStack Query cache after any successful mutation.
    if (method !== 'get' && method !== 'head' && method !== 'options') {
      queryClient.invalidateQueries();
    }
    return res;
  },
  (err) => {
    updateCsrfFromResponse(err.response);
    const refreshedToken = err.response?.headers?.['x-csrftoken'];
    const method = (err.config?.method || 'get').toLowerCase();
    const isUnsafe = method !== 'get' && method !== 'head' && method !== 'options';
    if (
      err.response?.status === 403 &&
      isUnsafe &&
      refreshedToken &&
      err.config &&
      !err.config._csrfRetried
    ) {
      const cookieToken = getCookie('csrftoken');
      if (cookieToken && cookieToken !== refreshedToken) {
        staleCookieToken = cookieToken;
      }
      csrfTokenInMemory = refreshedToken;
      err.config._csrfRetried = true;
      err.config.headers = { ...(err.config.headers || {}), 'X-CSRFToken': refreshedToken };
      return api.request(err.config);
    }
    const url = err.config?.url || '';
    // Don't hijack the login page (bad credentials) or the session-restore
    // call (AuthContext handles that 401 silently).
    const isAuthCall = url.includes('/auth/login') || url.includes('/auth/me');
    if (err.response?.status === 401 && !isAuthCall) {
      queryClient.clear();
      window.location.href = '/login';
    }
    return Promise.reject(err);
  },
);

export default api;
