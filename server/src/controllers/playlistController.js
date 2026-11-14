const Playlist = require('../models/Playlist');
const AppError = require('../utils/AppError');

exports.getUserPlaylists = async (req, res) => {
  const playlists = await Playlist.find({ userId: req.userId }).select('name tracks createdAt');
  res.json(playlists);
};

exports.createPlaylist = async (req, res) => {
  const playlist = await Playlist.create({
    userId: req.userId,
    name: req.body.name,
    tracks: [],
  });
  res.status(201).json(playlist);
};

exports.getPlaylistById = async (req, res) => {
  const playlist = await Playlist.findOne({ _id: req.params.id, userId: req.userId });
  if (!playlist) throw new AppError('Playlist not found', 404);
  res.json(playlist);
};

exports.renamePlaylist = async (req, res) => {
  const playlist = await Playlist.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId },
    { $set: { name: req.body.name.trim() } },
    { new: true, runValidators: true },
  );
  if (!playlist) throw new AppError('Playlist not found', 404);
  res.json(playlist);
};

exports.deletePlaylist = async (req, res) => {
  const playlist = await Playlist.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!playlist) throw new AppError('Playlist not found', 404);
  res.json({ deleted: true, playlistId: playlist._id.toString() });
};

exports.addTrackToPlaylist = async (req, res) => {
  const {
    spotifyId,
    trackId,
    title,
    artist,
    artwork,
    previewUrl,
    directAudioUrl,
    directAudioFormat,
    artistId,
    album,
    genre,
    trackViewUrl,
  } = req.body;
  const playlist = await Playlist.findOne({ _id: req.params.id, userId: req.userId });
  if (!playlist) throw new AppError('Playlist not found', 404);

  const alreadyExists = playlist.tracks.some((track) => track.spotifyId === spotifyId);
  if (alreadyExists) throw new AppError('Track already inside this playlist', 400);

  playlist.tracks.push({
    spotifyId,
    trackId,
    title,
    artist,
    artwork,
    previewUrl,
    directAudioUrl,
    directAudioFormat,
    artistId,
    album,
    genre,
    trackViewUrl,
  });
  await playlist.save();
  res.json(playlist);
};

exports.removeTrackFromPlaylist = async (req, res) => {
  const playlist = await Playlist.findOne({ _id: req.params.id, userId: req.userId });
  if (!playlist) throw new AppError('Playlist not found', 404);

  playlist.tracks = playlist.tracks.filter((track) => track._id.toString() !== req.params.trackId);
  await playlist.save();
  res.json(playlist);
};
