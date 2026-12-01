import apiClient from './apiClient';

export const getOverview = async () => {
  const response = await apiClient.get('/library/overview');
  return response.data;
};

export const getFavourites = async () => {
  const response = await apiClient.get('/library/favourites');
  return response.data;
};

export const addFavourite = async (track) => {
  const response = await apiClient.post('/library/favourites', track);
  return response.data;
};

export const removeFavourite = async (spotifyId) => {
  const response = await apiClient.delete(`/library/favourites/${encodeURIComponent(spotifyId)}`);
  return response.data;
};

export const getListeningHistory = async ({ page = 1, limit = 20 } = {}) => {
  const response = await apiClient.get('/library/history', { params: { page, limit } });
  return response.data;
};

export const clearListeningHistory = async () => {
  const response = await apiClient.delete('/library/history');
  return response.data;
};

export const recordListening = async (track) => {
  const response = await apiClient.post('/library/history', track);
  return response.data;
};
