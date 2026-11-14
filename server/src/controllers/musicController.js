const musicService = require('../services/musicService');
const countryMusicService = require('../services/countryMusicService');
const { getIsoCountryNames } = require('../utils/isoCountries');

const shouldForceRefresh = (req) => (req.get('Cache-Control') || '').toLowerCase().includes('no-cache');

const sendMusicResponse = (res, data) => {
  const metadata = musicService.getResponseMetadata(data);
  res.set('X-Music-Data-Source', metadata.source);
  if (metadata.cachedAt) res.set('X-Music-Data-Cached-At', new Date(metadata.cachedAt).toISOString());
  return res.json(data);
};

exports.getNewReleases = async (req, res) => {
  const tracks = await musicService.getTrendingTracks({ forceRefresh: shouldForceRefresh(req) });
  sendMusicResponse(res, tracks);
};

exports.searchTracks = async (req, res) => {
  const tracks = await musicService.searchTracks(req.query.q, { forceRefresh: shouldForceRefresh(req) });
  sendMusicResponse(res, tracks);
};

exports.getCountries = (req, res) => res.json(getIsoCountryNames());
exports.getGenres = (req, res) => res.json(musicService.getGenreCatalog());
exports.getGenreTracks = async (req, res) => {
  const tracks = await musicService.getGenreTracks(req.params.genreId, {
    page: req.query.page,
    pageSize: req.query.pageSize,
    forceRefresh: shouldForceRefresh(req),
  });
  sendMusicResponse(res, tracks);
};

exports.getCountryTracks = async (req, res) => {
  const tracks = await countryMusicService.getCountryTracks(req.params.countryCode, {
    page: req.query.page,
    pageSize: req.query.pageSize,
    genreId: req.query.genre,
    forceRefresh: shouldForceRefresh(req),
  });
  const metadata = countryMusicService.getResponseMetadata(tracks);
  res.set('X-Music-Data-Source', metadata.source);
  if (metadata.cachedAt) res.set('X-Music-Data-Cached-At', new Date(metadata.cachedAt).toISOString());
  res.json(tracks);
};

exports.getTrackDetails = async (req, res) => {
  const track = await musicService.getTrackDetails(req.params.trackId, { forceRefresh: shouldForceRefresh(req) });
  sendMusicResponse(res, track);
};

exports.getArtistDetails = async (req, res) => {
  const artist = await musicService.getArtistDetails(req.params.artistId, { forceRefresh: shouldForceRefresh(req) });
  sendMusicResponse(res, artist);
};

exports.getAlbumDetails = async (req, res) => {
  const album = await musicService.getAlbumDetails(req.params.albumId, { forceRefresh: shouldForceRefresh(req) });
  sendMusicResponse(res, album);
};

exports.resolveTrack = async (req, res) => {
  const result = await musicService.resolveTrack(req.query);
  res.json(result);
};
