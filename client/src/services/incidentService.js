import { api } from './api';

export const incidentService = {
  async list(params = {}) {
    const cleaned = Object.fromEntries(
      Object.entries(params).filter(
        ([, value]) => value !== '' && value !== null && value !== undefined
      )
    );
    const { data } = await api.get('/incidents', { params: cleaned });
    return { items: data.data, meta: data.meta };
  },

  async getById(id) {
    const { data } = await api.get(`/incidents/${encodeURIComponent(id)}`);
    return data.data;
  },

  async create(payload) {
    const { data } = await api.post('/incidents', payload);
    return data.data;
  },

  async update(id, payload) {
    const { data } = await api.patch(`/incidents/${encodeURIComponent(id)}`, payload);
    return data.data;
  },

  async updateStatus(id, payload) {
    const { data } = await api.patch(`/incidents/${encodeURIComponent(id)}/status`, payload);
    return data.data;
  },

  async assign(id, assignedTo) {
    const { data } = await api.patch(`/incidents/${encodeURIComponent(id)}/assign`, {
      assignedTo: assignedTo || null,
    });
    return data.data;
  },

  async remove(id) {
    const { data } = await api.delete(`/incidents/${encodeURIComponent(id)}`);
    return data.data;
  },

  async getActivity(id) {
    const { data } = await api.get(`/incidents/${encodeURIComponent(id)}/activity`);
    return data.data;
  },

  async getComments(id) {
    const { data } = await api.get(`/incidents/${encodeURIComponent(id)}/comments`);
    return data.data;
  },

  async addComment(id, content) {
    const { data } = await api.post(`/incidents/${encodeURIComponent(id)}/comments`, { content });
    return data.data;
  },
};
