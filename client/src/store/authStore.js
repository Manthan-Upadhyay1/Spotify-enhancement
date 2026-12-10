import { create } from 'zustand';
import { api, registerUnauthorizedHandler, setAccessToken } from '../lib/api.js';
import { connectSocket, disconnectSocket } from '../lib/socket.js';

export const useAuthStore = create((set, get) => ({
  user: null,
  booting: true,

  async bootstrap() {
    registerUnauthorizedHandler(() => {
      disconnectSocket();
      set({ user: null, booting: false });
    });
    try {
      const { data } = await api.post('/auth/refresh');
      setAccessToken(data.accessToken);
      set({ user: data.user, booting: false });
      connectSocket();
    } catch {
      setAccessToken(null);
      set({ user: null, booting: false });
    }
  },

  async login(identifier, password) {
    const { data } = await api.post('/auth/login', { identifier, password });
    setAccessToken(data.accessToken);
    set({ user: data.user, booting: false });
    connectSocket();
    return data.user;
  },

  async register(payload) {
    const { data } = await api.post('/auth/register', payload);
    setAccessToken(data.accessToken);
    set({ user: data.user, booting: false });
    connectSocket();
    return data.user;
  },

  async logout() {
    await api.post('/auth/logout').catch(() => {});
    disconnectSocket();
    setAccessToken(null);
    set({ user: null });
  },

  async updatePreferences(patch) {
    const prev = get().user;
    if (!prev) return null;
    const optimistic = { ...prev, preferences: { ...prev.preferences, ...patch } };
    set({ user: optimistic });
    const { data } = await api.patch('/auth/preferences', patch);
    set({ user: data.user });
    return data.user;
  },
}));
