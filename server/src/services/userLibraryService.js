const Favourite = require('../models/Favourite');
const ListeningHistory = require('../models/ListeningHistory');
const Playlist = require('../models/Playlist');
const AppError = require('../utils/AppError');

const toTrackSnapshot = (track) => ({
  spotifyId: track.spotifyId.trim(),
  trackId: track.trackId || null,
  title: track.title.trim(),
  artist: track.artist.trim(),
  artistId: track.artistId || null,
  album: track.album || null,
  genre: track.genre || null,
  artwork: track.artwork || null,
  previewUrl: track.previewUrl || null,
  directAudioUrl: track.directAudioUrl || null,
  directAudioFormat: track.directAudioFormat || null,
  trackViewUrl: track.trackViewUrl || null,
});

exports.getOverview = async (userId) => {
  const [playlistCount, favouriteCount, listeningCount, recentHistory] = await Promise.all([
    Playlist.countDocuments({ userId }),
    Favourite.countDocuments({ userId }),
    ListeningHistory.countDocuments({ userId }),
    ListeningHistory.find({ userId }).sort({ playedAt: -1 }).limit(8).lean(),
  ]);

  return {
    totals: {
      playlists: playlistCount,
      favourites: favouriteCount,
      listeningEvents: listeningCount,
    },
    recentHistory,
  };
};

exports.getFavourites = async (userId) => Favourite
  .find({ userId })
  .sort({ addedAt: -1 })
  .lean();

exports.addFavourite = async (userId, track) => {
  const snapshot = toTrackSnapshot(track);
  try {
    return await Favourite.findOneAndUpdate(
      { userId, spotifyId: snapshot.spotifyId },
      { $setOnInsert: { userId, ...snapshot } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
  } catch (error) {
    if (error.code === 11000) {
      const existingFavourite = await Favourite.findOne({ userId, spotifyId: snapshot.spotifyId });
      if (existingFavourite) return existingFavourite;
    }
    throw error;
  }
};

exports.removeFavourite = async (userId, spotifyId) => {
  const favourite = await Favourite.findOneAndDelete({ userId, spotifyId });
  if (!favourite) throw new AppError('Favourite not found', 404);
  return { removed: true, spotifyId };
};

exports.getListeningHistory = async (userId, { page, limit }) => {
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    ListeningHistory.find({ userId })
      .sort({ playedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ListeningHistory.countDocuments({ userId }),
  ]);

  return {
    items,
    page,
    limit,
    total,
    pageCount: Math.ceil(total / limit),
  };
};

exports.clearListeningHistory = async (userId) => {
  const result = await ListeningHistory.deleteMany({ userId });
  return { cleared: result.deletedCount };
};

exports.recordListening = async (userId, track) => ListeningHistory.create({
  userId,
  ...toTrackSnapshot(track),
  playedAt: new Date(),
});
