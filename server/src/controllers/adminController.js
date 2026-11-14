const adminService = require('../services/adminService');

exports.getOverview = async (req, res) => res.json(await adminService.getOverview(req.query.range || '30d'));
exports.getAnalytics = async (req, res) => res.json(await adminService.getAnalytics(req.query.range || '30d'));
exports.getUsers = async (req, res) => res.json(await adminService.getUsers(req.query));
exports.getUserDetails = async (req, res) => res.json(await adminService.getUserDetails(req.params.userId));
exports.getUserFavourites = async (req, res) => res.json(await adminService.getUserFavourites(req.params.userId, req.query));
exports.getUserPlaylists = async (req, res) => res.json(await adminService.getUserPlaylists(req.params.userId, req.query));
exports.updateUserStatus = async (req, res) => res.json(await adminService.updateUserStatus(req.user, req.params.userId, req.body.status));
exports.deleteUser = async (req, res) => res.json(await adminService.deleteUser(req.user, req.params.userId));
exports.getActivity = async (req, res) => res.json(await adminService.getActivity(req.query));
