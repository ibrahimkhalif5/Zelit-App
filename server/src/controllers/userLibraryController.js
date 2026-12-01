const userLibraryService = require('../services/userLibraryService');

exports.getOverview = async (req, res) => {
  const overview = await userLibraryService.getOverview(req.userId);
  res.json(overview);
};

exports.getFavourites = async (req, res) => {
  const favourites = await userLibraryService.getFavourites(req.userId);
  res.json(favourites);
};

exports.addFavourite = async (req, res) => {
  const favourite = await userLibraryService.addFavourite(req.userId, req.body);
  res.status(201).json(favourite);
};

exports.removeFavourite = async (req, res) => {
  const result = await userLibraryService.removeFavourite(req.userId, req.params.spotifyId);
  res.json(result);
};

exports.getListeningHistory = async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const history = await userLibraryService.getListeningHistory(req.userId, {
    page: Number(page),
    limit: Number(limit),
  });
  res.json(history);
};

exports.clearListeningHistory = async (req, res) => {
  const result = await userLibraryService.clearListeningHistory(req.userId);
  res.json(result);
};

exports.recordListening = async (req, res) => {
  const record = await userLibraryService.recordListening(req.userId, req.body);
  res.status(201).json(record);
};
