import axios from 'axios';

const TOKEN_KEY = 'chordMastersToken';
const USER_KEY = 'chordMastersUser';
const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

export function getStoredSession() {
  try {
    const token = localStorage.getItem(TOKEN_KEY) || '';
    const rawUser = localStorage.getItem(USER_KEY);
    const user = rawUser ? JSON.parse(rawUser) : null;
    return { token, user };
  } catch {
    return { token: '', user: null };
  }
}

export function saveStoredSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearStoredSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export const apiClient = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const { token } = getStoredSession();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    const payload = response.data ?? {};
    if (payload.success === false) {
      const msg = Array.isArray(payload.message)
        ? payload.message.join(', ')
        : payload.message || payload.error || `Request failed (${response.status})`;
      const err = new Error(msg);
      err.status = response.status;
      return Promise.reject(err);
    }
    return payload.data !== undefined ? payload.data : payload;
  },
  (error) => {
    const status = error.response?.status;
    const payload = error.response?.data || {};
    const msg = Array.isArray(payload.message)
      ? payload.message.join(', ')
      : payload.message || payload.error || error.message || `Request failed (${status || 'network'})`;
    const err = new Error(msg);
    err.status = status;
    return Promise.reject(err);
  },
);

export async function apiRequest(path, options = {}) {
  let data = options.data;
  if (data === undefined && options.body !== undefined) {
    data = typeof options.body === 'string' ? JSON.parse(options.body) : options.body;
  }

  return apiClient.request({
    url: path,
    method: options.method || 'GET',
    data,
    headers: options.headers,
  });
}

export function formatPrice(amount) {
  return `$${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
