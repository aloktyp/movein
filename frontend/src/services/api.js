import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Only redirect if we're not already on the login page
      if (window.location.pathname !== '/login') {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
};

export const alertAPI = {
  createAlert: (alertData) => api.post('/alerts', alertData),
  getAlerts: (params) => api.get('/alerts', { params }),
  getAlert: (alertId) => api.get(`/alerts/${alertId}`),
  resolveAlert: (alertId, reason) => api.patch(`/alerts/${alertId}/resolve`, { reason }),
  getDriverAlerts: (driverId) => api.get(`/alerts/driver/${driverId}`),
};

export const dashboardAPI = {
  getStats: () => api.get('/dashboard/stats'),
  getTopOffenders: (limit = 5) => api.get('/dashboard/top-offenders', { params: { limit } }),
  getRecentAlerts: (limit = 10) => api.get('/dashboard/recent-alerts', { params: { limit } }),
  getAutoClosedAlerts: (hours = 24) => api.get('/dashboard/auto-closed', { params: { hours } }),
  getTrends: (days = 7) => api.get('/dashboard/trends', { params: { days } }),
  getRules: () => api.get('/dashboard/rules'),
  getJobStats: () => api.get('/dashboard/job-stats'),
  getRuleStats: () => api.get('/dashboard/rule-stats'),
};

export default api;
