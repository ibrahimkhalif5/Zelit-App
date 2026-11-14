const mongoose = require('mongoose');
const hasText = (value) => typeof value === 'string' && value.trim().length > 0;

exports.validateTrackSnapshot = (req) => {
  const { spotifyId, title, artist } = req.body || {};
  if (!hasText(spotifyId) || !hasText(title) || !hasText(artist)) {
    return 'Track ID, title and artist are required';
  }
  if (spotifyId.length > 200 || title.length > 300 || artist.length > 300) {
    return 'Track metadata exceeds the permitted length';
  }
  return null;
};

exports.validateFavouriteId = (req) => (
  hasText(req.params.spotifyId) && req.params.spotifyId.length <= 200
    ? null
    : 'A valid track ID is required'
);

exports.validateHistoryPagination = (req) => {
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 20);
  if (!Number.isInteger(page) || page < 1) return 'Page must be a positive integer';
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) return 'Limit must be between 1 and 100';
  return null;
};

exports.validatePlaylistId = (req) => (
  mongoose.Types.ObjectId.isValid(req.params.id) ? null : 'A valid playlist ID is required'
);

exports.validatePlaylistTrackId = (req) => (
  mongoose.Types.ObjectId.isValid(req.params.trackId) ? null : 'A valid playlist track ID is required'
);
