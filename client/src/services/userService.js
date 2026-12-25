import { api } from './api';

export const userService = {
  async list() {
    const { data } = await api.get('/users');
    return data.data;
  },

  async getById(id) {
    const { data } = await api.get(`/users/${encodeURIComponent(id)}`);
    return data.data;
  },

  async updateProfile(payload) {
    const { data } = await api.patch('/users/me', payload);
    return data.data;
  },
};
