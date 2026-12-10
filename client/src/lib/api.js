import axios from 'axios';

let accessToken = null;
let onUnauthorized = null;
let refreshPromise = null;

export function getDeviceId() {
  let id = sessionStorage.getItem('rs_device_id');
  if (!id) {
    id = `web-${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem('rs_device_id', id);
  }
  return id;
}

export function setAccessToken(token) {
  accessToken = token || null;
}

export function getAccessToken() {
  return accessToken;
}

export function registerUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  config.headers['x-device-id'] = getDeviceId();
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const orig = err.config;
    const isAuthEndpoint = orig?.url?.includes('/auth/login') || orig?.url?.includes('/auth/register') || orig?.url?.includes('/auth/refresh');
    if (err.response?.status === 401 && orig && !orig._retry && !isAuthEndpoint) {
      orig._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post('/api/auth/refresh', {}, { withCredentials: true })
            .then((r) => {
              setAccessToken(r.data.accessToken);
              return r.data.accessToken;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const token = await refreshPromise;
        orig.headers.Authorization = `Bearer ${token}`;
        return api(orig);
      } catch {
        setAccessToken(null);
        onUnauthorized?.();
      }
    }
    return Promise.reject(err);
  }
);
