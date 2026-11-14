import apiClient from './apiClient';

export const getPlaylists = async () => {
  const response = await apiClient.get('/playlists');
  return response.data;
};

export const createPlaylist = async (name) => {
  const response = await apiClient.post('/playlists', { name });
  return response.data;
};

export const getPlaylist = async (playlistId) => {
  const response = await apiClient.get(`/playlists/${playlistId}`);
  return response.data;
};

export const renamePlaylist = async (playlistId, name) => {
  const response = await apiClient.patch(`/playlists/${playlistId}`, { name });
  return response.data;
};

export const deletePlaylist = async (playlistId) => {
  const response = await apiClient.delete(`/playlists/${playlistId}`);
  return response.data;
};

export const addTrack = async (playlistId, track) => {
  const response = await apiClient.post(`/playlists/${playlistId}/tracks`, {
    spotifyId: track.spotifyId,
    trackId: track.trackId,
    title: track.title,
    artist: track.artist,
    artwork: track.artwork,
    previewUrl: track.previewUrl,
    directAudioUrl: track.directAudioUrl,
    directAudioFormat: track.directAudioFormat,
    artistId: track.artistId,
    album: track.album,
    genre: track.genre,
    trackViewUrl: track.trackViewUrl,
  });
  return response.data;
};

export const removeTrack = async (playlistId, trackId) => {
  const response = await apiClient.delete(`/playlists/${playlistId}/tracks/${trackId}`);
  return response.data;
};
