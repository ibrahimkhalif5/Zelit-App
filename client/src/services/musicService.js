import apiClient from './apiClient';
import { isSupportedDirectAudioUrl } from '../utils/audioSources';

const responseSources = new WeakMap();
let genreOptionsCache = null;
let genreOptionsRequest = null;

const returnMusicData = (response) => {
  if (response.data && typeof response.data === 'object') {
    responseSources.set(response.data, {
      source: response.headers?.['x-music-data-source'] || 'provider',
      cachedAt: response.headers?.['x-music-data-cached-at'] || null,
    });
  }
  return response.data;
};

const refreshConfig = (forceRefresh) => (forceRefresh ? { headers: { 'Cache-Control': 'no-cache' } } : undefined);

export const getMusicDataMetadata = (data) => responseSources.get(data) || { source: 'provider', cachedAt: null };

export const isApplePreviewUrl = (value) => {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:'
      && ['audio-ssl.itunes.apple.com', 'audio.itunes.apple.com'].includes(url.hostname)
      && /audiopreview/i.test(url.pathname);
  } catch {
    return false;
  }
};

export { isSupportedDirectAudioUrl };

export const getTrendingTracks = async ({ forceRefresh = false } = {}) => {
  const response = await apiClient.get('/music/new-releases', refreshConfig(forceRefresh));
  return returnMusicData(response);
};

export const searchTracks = async (query, { forceRefresh = false } = {}) => {
  const response = await apiClient.get('/music/search', { ...refreshConfig(forceRefresh), params: { q: query } });
  return returnMusicData(response);
};

export const getCountries = async () => {
  const response = await apiClient.get('/music/countries');
  return response.data;
};

export const getGenreOptions = async () => {
  if (genreOptionsCache) return genreOptionsCache;
  if (!genreOptionsRequest) {
    genreOptionsRequest = apiClient.get('/music/genres')
      .then(({ data }) => {
        genreOptionsCache = data;
        return data;
      })
      .finally(() => { genreOptionsRequest = null; });
  }
  return genreOptionsRequest;
};

export const getCountryTracks = async (countryCode, { genre = '', page = 1, pageSize = 12, forceRefresh = false } = {}) => {
  const response = await apiClient.get(`/music/country/${countryCode}`, {
    ...refreshConfig(forceRefresh),
    params: { genre: genre || undefined, page, pageSize },
  });
  return returnMusicData(response);
};

export const getGenreTracks = async (genreId, { page = 1, pageSize = 12, forceRefresh = false } = {}) => {
  const response = await apiClient.get(`/music/genre/${genreId}`, {
    ...refreshConfig(forceRefresh),
    params: { page, pageSize },
  });
  return returnMusicData(response);
};

export const getTrackDetails = async (trackId, { forceRefresh = false } = {}) => {
  const response = await apiClient.get(`/music/tracks/${trackId}`, refreshConfig(forceRefresh));
  return returnMusicData(response);
};

export const getArtistDetails = async (artistId, { forceRefresh = false } = {}) => {
  const response = await apiClient.get(`/music/artists/${artistId}`, refreshConfig(forceRefresh));
  return returnMusicData(response);
};

export const getAlbumDetails = async (albumId, { forceRefresh = false } = {}) => {
  const response = await apiClient.get(`/music/albums/${albumId}`, refreshConfig(forceRefresh));
  return returnMusicData(response);
};

export const resolveTrack = async (track) => {
  const response = await apiClient.get('/music/resolve', {
    params: {
      spotifyId: track.spotifyId,
      trackId: track.trackId,
      title: track.title,
      artist: track.artist,
      previewUrl: track.previewUrl,
      directAudioUrl: track.directAudioUrl,
      directAudioFormat: track.directAudioFormat,
      durationMs: track.durationMs,
    },
  });
  return response.data;
};
