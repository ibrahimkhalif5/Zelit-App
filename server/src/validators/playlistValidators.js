const hasText = (value) => typeof value === 'string' && value.trim().length > 0;
const mongoose = require('mongoose');

exports.validateCreatePlaylist = (req) => (
  hasText(req.body?.name) ? null : 'Playlist name is required'
);

exports.validateAddTrack = (req) => {
  const { spotifyId, title, artist } = req.body || {};
  return hasText(spotifyId) && hasText(title) && hasText(artist)
    ? null
    : 'Track ID, title and artist are required';
};

exports.validatePlaylistNameUpdate = (req) => {
  const { name } = req.body || {};
  if (!hasText(name)) return 'Playlist name is required';
  if (name.trim().length > 80) return 'Playlist name cannot exceed 80 characters';
  return null;
};

exports.validatePlaylistId = (req) => (
  mongoose.Types.ObjectId.isValid(req.params.id) ? null : 'A valid playlist ID is required'
);

exports.validatePlaylistTrackId = (req) => (
  mongoose.Types.ObjectId.isValid(req.params.trackId) ? null : 'A valid playlist track ID is required'
);
