import { api, clearCsrfToken, setCsrfToken } from './api';

export const authService = {
  async register(payload) {
    const { data } = await api.post('/auth/register', payload);
    setCsrfToken(data.data?.csrfToken);
    return data.data.user;
  },

  async login(payload) {
    const { data } = await api.post('/auth/login', payload);
    setCsrfToken(data.data?.csrfToken);
    return data.data.user;
  },

  async logout() {
    try {
      await api.post('/auth/logout');
    } finally {
      clearCsrfToken();
    }
  },

  async getCurrentUser() {
    const { data } = await api.get('/auth/me');
    setCsrfToken(data.data?.csrfToken);
    return data.data.user;
  },
};
