/**
 * Unified Microservice API Client Factory for Mining Operations Platform.
 * Every module calls createServiceClient('<slug>') to communicate with
 * `${GATEWAY_URL}/svc/<slug>/api/v1` via BFF HttpOnly SSO Cookie (with local JWT fallback).
 */

export const GATEWAY_URL = (import.meta.env.VITE_GATEWAY_URL ?? 'http://localhost:8000').replace(/\/$/, '');

const STATUS_MESSAGES = {
  400: 'Invalid request. Please check your input and try again.',
  401: 'Your session has expired. Please sign in again.',
  403: 'You do not have permission to perform this action.',
  404: 'The requested record was not found.',
  409: 'This action conflicts with existing data. Please review and try again.',
  413: 'The uploaded file is too large.',
  422: 'Some fields have invalid values. Please check your input.',
  429: 'Too many requests. Please wait a moment and try again.',
  500: 'A server error occurred. Please try again later.',
  502: 'The upstream service is temporarily unavailable.',
  503: 'This microservice backend is currently offline. Please start it via start-all.cmd.',
  504: 'The server took too long to respond. Please try again.',
};

function formatFieldName(loc) {
  if (!Array.isArray(loc)) return '';
  const parts = loc.filter((p) => !['body', 'query', 'path'].includes(p));
  return parts
    .map((p) => String(p).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()))
    .join(' > ');
}

export function extractApiError(data, status) {
  if (data) {
    if (typeof data === 'string' && data.trim()) return data.trim();
    if (typeof data.detail === 'string' && data.detail.trim()) return data.detail.trim();
    if (Array.isArray(data.detail) && data.detail.length > 0) {
      const msgs = data.detail
        .map((item) => {
          if (typeof item === 'string') return item;
          const msg = String(item?.msg || 'Invalid value').replace(/^Value error,\s*/i, '');
          const field = formatFieldName(item?.loc);
          return field ? `${field}: ${msg}` : msg;
        })
        .filter(Boolean);
      if (msgs.length) return msgs.join('; ');
    }
    if (typeof data.message === 'string' && data.message.trim()) return data.message.trim();
  }
  return STATUS_MESSAGES[status] || `Request failed (HTTP ${status || 'Unknown'}).`;
}

export class ApiError extends Error {
  constructor(message, status, payload = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

export function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      qs.set(k, String(v));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export function getGatewayOrigin() {
  if (!GATEWAY_URL) return window.location.origin;
  try {
    return new URL(GATEWAY_URL).origin;
  } catch {
    return window.location.origin;
  }
}

export async function ssoGatewayLogin(email, password) {
  const res = await fetch(`${GATEWAY_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new ApiError(data?.detail || `SSO sign-in failed (HTTP ${res.status}).`, res.status, data);
    throw err;
  }
  return data;
}

export async function ssoGatewayLogout() {
  try {
    await fetch(`${GATEWAY_URL}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // Ignore network errors during single logout
  }
}

export function createServiceClient(slug) {
  const API_ORIGIN = `${GATEWAY_URL}/svc/${slug}`;
  const API_BASE = `${API_ORIGIN}/api/v1`;
  const ACCESS_KEY = `mp_${slug}_access_token`;
  const REFRESH_KEY = `mp_${slug}_refresh_token`;

  const getAccessToken = () => localStorage.getItem(ACCESS_KEY);
  const getRefreshToken = () => localStorage.getItem(REFRESH_KEY);
  const setTokens = (access, refresh) => {
    if (access) localStorage.setItem(ACCESS_KEY, access);
    if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
  };
  const clearTokens = () => {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  };

  const tokenStorage = {
    getAccess: getAccessToken,
    getRefresh: getRefreshToken,
    setTokens,
    clear: clearTokens,
  };

  function getMediaUrl(path) {
    if (!path) return '';
    if (
      path.startsWith('http://') ||
      path.startsWith('https://') ||
      path.startsWith('blob:') ||
      path.startsWith('data:')
    ) {
      return path;
    }
    return `${API_ORIGIN}${path.startsWith('/') ? path : `/${path}`}`;
  }

  let refreshPromise = null;
  async function attemptRefresh() {
    const refresh = getRefreshToken();
    if (!refresh) return null;
    if (!refreshPromise) {
      refreshPromise = fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refresh }),
      })
        .then(async (res) => {
          if (!res.ok) {
            clearTokens();
            return null;
          }
          const data = await res.json().catch(() => null);
          if (!data?.access_token) {
            clearTokens();
            return null;
          }
          setTokens(data.access_token, data.refresh_token);
          return data.access_token;
        })
        .catch(() => null)
        .finally(() => {
          refreshPromise = null;
        });
    }
    return refreshPromise;
  }

  async function apiRequest(
    path,
    { method = 'GET', body, params, auth = true, skipAuth = false, _retried = false } = {}
  ) {
    const noAuth = skipAuth || auth === false;
    const url = `${API_BASE}${path}${buildQuery(params)}`;
    const isFormData = body instanceof FormData;

    const headers = {};
    if (!isFormData && body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (!noAuth) {
      const token = getAccessToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }

    let res;
    try {
      res = await fetch(url, {
        credentials: 'include',
        method,
        headers,
        body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new ApiError(
        `Unable to connect to ${slug} service via API Gateway (${GATEWAY_URL}).`,
        0
      );
    }

    if (res.status === 401 && !noAuth && !_retried && getRefreshToken()) {
      const newToken = await attemptRefresh();
      if (newToken) {
        return apiRequest(path, { method, body, params, auth, skipAuth, _retried: true });
      }
    }

    if (res.status === 204) return null;

    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('application/json')
      ? await res.json().catch(() => null)
      : await res.text().catch(() => null);

    if (!res.ok) {
      const err = new ApiError(extractApiError(data, res.status), res.status, data);
      err.errors = data?.errors || null;
      throw err;
    }

    return data;
  }

  async function downloadFile(path, { params, filename = 'export.csv' } = {}) {
    const url = `${API_BASE}${path}${buildQuery(params)}`;
    const headers = {};
    const token = getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(url, { credentials: 'include', headers });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new ApiError(extractApiError(data, res.status), res.status, data);
    }
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objUrl);
  }

  async function fetchAuthHtml(path) {
    const url = `${API_BASE}${path}`;
    const headers = {};
    const token = getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(url, { credentials: 'include', headers });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new ApiError(extractApiError(data, res.status), res.status, data);
    }
    return res.text();
  }

  return {
    API_BASE,
    API_ORIGIN,
    ApiError,
    extractApiError,
    buildQuery,
    getMediaUrl,
    getAccessToken,
    getRefreshToken,
    setTokens,
    clearTokens,
    tokenStorage,
    apiRequest,
    apiDownload: downloadFile,
    downloadFile,
    downloadCsv: downloadFile,
    fetchAuthHtml,
    getGatewayOrigin,
    ssoGatewayLogin,
    ssoGatewayLogout,
  };
}
