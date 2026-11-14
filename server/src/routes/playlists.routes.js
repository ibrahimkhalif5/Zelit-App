// 

const express = require('express');
const router = express.Router();
const playlistController = require('../controllers/playlistController');
const authMiddleware = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');
const validateRequest = require('../validators/validateRequest');
const {
  validateAddTrack,
  validateCreatePlaylist,
  validatePlaylistId,
  validatePlaylistNameUpdate,
  validatePlaylistTrackId,
} = require('../validators/playlistValidators');

router.use(authMiddleware, authorizeRoles('USER', 'ADMIN'));

router.get('/', playlistController.getUserPlaylists);
router.post('/', validateRequest(validateCreatePlaylist), playlistController.createPlaylist);
router.get('/:id', validateRequest(validatePlaylistId), playlistController.getPlaylistById);
router.patch('/:id', validateRequest(validatePlaylistId), validateRequest(validatePlaylistNameUpdate), playlistController.renamePlaylist);
router.delete('/:id', validateRequest(validatePlaylistId), playlistController.deletePlaylist);
router.post('/:id/tracks', validateRequest(validatePlaylistId), validateRequest(validateAddTrack), playlistController.addTrackToPlaylist);
router.delete('/:id/tracks/:trackId', validateRequest(validatePlaylistId), validateRequest(validatePlaylistTrackId), playlistController.removeTrackFromPlaylist);

module.exports = router;
