// links playlist directly to the creating user.
// My playlist database

const mongoose = require('mongoose');

const TrackSchema = new mongoose.Schema({
  spotifyId: { type: String, required: true }, // Unified track identifier
  trackId: { type: String },
  title: { type: String, required: true },
  artist: { type: String, required: true },
  artwork: { type: String },
  previewUrl: { type: String },
  directAudioUrl: { type: String },
  directAudioFormat: { type: String },
  artistId: { type: String },
  album: { type: String },
  genre: { type: String },
  trackViewUrl: { type: String },
  addedAt: { type: Date, default: Date.now }
});

const PlaylistSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true, trim: true },
  tracks: [TrackSchema],
  createdAt: { type: Date, default: Date.now }
});

PlaylistSchema.index({ createdAt: -1 });
PlaylistSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Playlist', PlaylistSchema);
