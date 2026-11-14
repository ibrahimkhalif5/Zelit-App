const mongoose = require('mongoose');

const ListeningHistorySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  spotifyId: { type: String, required: true, trim: true },
  trackId: { type: String, default: null },
  title: { type: String, required: true, trim: true, maxlength: 300 },
  artist: { type: String, required: true, trim: true, maxlength: 300 },
  artistId: { type: String, default: null },
  album: { type: String, default: null, maxlength: 300 },
  genre: { type: String, default: null, maxlength: 100 },
  artwork: { type: String, default: null },
  previewUrl: { type: String, default: null },
  directAudioUrl: { type: String, default: null },
  directAudioFormat: { type: String, default: null },
  trackViewUrl: { type: String, default: null },
  playedAt: { type: Date, default: Date.now },
});

ListeningHistorySchema.index({ userId: 1, playedAt: -1 });
ListeningHistorySchema.index({ playedAt: -1 });

module.exports = mongoose.model('ListeningHistory', ListeningHistorySchema);
