import { api } from './api';

export const analyticsService = {
  async getDashboardSummary() {
    const { data } = await api.get('/dashboard/summary');
    return data.data;
  },

  async getDashboardActivity(limit = 10) {
    const { data } = await api.get('/dashboard/activity', { params: { limit } });
    return data.data;
  },

  async getSeverity(params = {}) {
    const { data } = await api.get('/analytics/severity', { params });
    return data.data;
  },

  async getStatus(params = {}) {
    const { data } = await api.get('/analytics/status', { params });
    return data.data;
  },

  async getTrends(params = {}) {
    const { data } = await api.get('/analytics/trends', { params });
    return data.data;
  },

  async getResolution(params = {}) {
    const { data } = await api.get('/analytics/resolution', { params });
    return data.data;
  },

  async getWorkload(params = {}) {
    const { data } = await api.get('/analytics/workload', { params });
    return data.data;
  },
};
