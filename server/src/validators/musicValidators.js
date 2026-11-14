const hasText = (value) => typeof value === 'string' && value.trim().length > 0;
const { isSupportedDirectAudioUrl } = require('../utils/audioSources');
const { isIsoCountryCode } = require('../utils/isoCountries');
const musicGenres = require('../services/musicGenres');

exports.validateSearch = (req) => (
  hasText(req.query.q) ? null : 'A search query is required'
);

exports.validateCountry = (req) => (
  isIsoCountryCode(req.params.countryCode) ? null : 'A valid ISO 3166-1 alpha-2 country code is required'
);

exports.validateCountryDiscovery = (req) => {
  if (req.query.genre && !musicGenres.isSupportedGenre(req.query.genre)) return 'A supported genre is required';
  return exports.validateDiscoveryPagination(req);
};

exports.validateGenre = (req) => (
  musicGenres.isSupportedGenre(req.params.genreId) ? null : 'A supported genre is required'
);

exports.validateDiscoveryPagination = (req) => {
  const page = Number(req.query.page || 1);
  const pageSize = Number(req.query.pageSize || 12);
  if (!Number.isInteger(page) || page < 1) return 'Page must be a positive integer';
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 24) return 'Page size must be between 1 and 24';
  return null;
};

exports.validateTrackResolution = (req) => {
  const { spotifyId, title, artist } = req.query;
  if (!hasText(spotifyId) || !hasText(title) || !hasText(artist)) return 'Missing track parameters';
  if (spotifyId.length > 200 || title.length > 300 || artist.length > 300) return 'Track parameters are too long';
  if (req.query.trackId && !/^\d{1,20}$/.test(req.query.trackId)) return 'A valid Apple track ID is required';
  if (req.query.previewUrl && (typeof req.query.previewUrl !== 'string' || req.query.previewUrl.length > 2048)) {
    return 'Preview URL is invalid';
  }
  if (req.query.directAudioUrl && !isSupportedDirectAudioUrl(req.query.directAudioUrl, req.query.directAudioFormat)) {
    return 'Direct audio URL must be an HTTPS MP3, M4A, AAC, OGG or WAV URL';
  }
  if (req.query.durationMs !== undefined && req.query.durationMs !== ''
    && (!Number.isFinite(Number(req.query.durationMs)) || Number(req.query.durationMs) < 0 || Number(req.query.durationMs) > 3600000)) {
    return 'Track duration is invalid';
  }
  return null;
};

exports.validateProviderId = (req) => (
  /^\d{1,20}$/.test(req.params.trackId || req.params.artistId || req.params.albumId || '')
    ? null
    : 'A valid Apple catalog ID is required'
);
