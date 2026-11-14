import axios from 'axios';
import API_URL from '../api';

const apiClient = axios.create({
  baseURL: API_URL,
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url || '';
    const isAuthenticationForm = /\/auth\/(login|register)$/.test(requestUrl);
    const isSuspended = error.response?.data?.code === 'ACCOUNT_SUSPENDED';
    if ((error.response?.status === 401 || isSuspended) && !isAuthenticationForm && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('sonix:unauthorized'));
    }
    return Promise.reject(error);
  },
);

export default apiClient;
