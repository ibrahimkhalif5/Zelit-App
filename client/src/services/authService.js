import apiClient from './apiClient';

export const register = async (credentials) => {
  const response = await apiClient.post('/auth/register', credentials);
  return response.data;
};

export const login = async (credentials) => {
  const response = await apiClient.post('/auth/login', credentials);
  return response.data;
};

export const logout = async () => {
  const response = await apiClient.post('/auth/logout');
  return response.data;
};

export const getProfile = async () => {
  const response = await apiClient.get('/auth/me');
  return response.data;
};

export const updateProfile = async (profile) => {
  const response = await apiClient.patch('/auth/me', profile);
  return response.data;
};

export const changePassword = async (passwords) => {
  const response = await apiClient.patch('/auth/me/password', passwords);
  return response.data;
};
