const authService = require('../services/authService');

exports.register = async (req, res) => {
  const result = await authService.register(req.body);
  res.status(201).json(result);
};

exports.login = async (req, res) => {
  const result = await authService.login(req.body);
  res.json(result);
};

exports.logout = (req, res) => {
  res.json({ loggedOut: true });
};

exports.getProfile = async (req, res) => {
  const user = await authService.getProfile(req.user.id);
  res.json(user);
};

exports.updateProfile = async (req, res) => {
  const user = await authService.updateProfile(req.user.id, req.body);
  res.json(user);
};

exports.changePassword = async (req, res) => {
  const result = await authService.changePassword(req.user.id, req.body);
  res.json(result);
};
