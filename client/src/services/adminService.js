import apiClient from './apiClient';

export const getAdminOverview = (range) => apiClient.get('/admin/overview', { params: { range } }).then(({ data }) => data);
export const getAdminAnalytics = (range) => apiClient.get('/admin/analytics', { params: { range } }).then(({ data }) => data);
export const getAdminUsers = (params) => apiClient.get('/admin/users', { params }).then(({ data }) => data);
export const getAdminUser = (userId) => apiClient.get(`/admin/users/${userId}`).then(({ data }) => data);
export const getAdminUserFavourites = (userId, params) => apiClient.get(`/admin/users/${userId}/favourites`, { params }).then(({ data }) => data);
export const getAdminUserPlaylists = (userId, params) => apiClient.get(`/admin/users/${userId}/playlists`, { params }).then(({ data }) => data);
export const updateAdminUserStatus = (userId, status) => apiClient.patch(`/admin/users/${userId}/status`, { status }).then(({ data }) => data);
export const deleteAdminUser = (userId) => apiClient.delete(`/admin/users/${userId}`).then(({ data }) => data);
export const getAdminActivity = (params) => apiClient.get('/admin/activity', { params }).then(({ data }) => data);
