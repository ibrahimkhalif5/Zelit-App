const express = require('express');
const userLibraryController = require('../controllers/userLibraryController');
const authMiddleware = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');
const validateRequest = require('../validators/validateRequest');
const {
  validateFavouriteId,
  validateHistoryPagination,
  validateTrackSnapshot,
} = require('../validators/libraryValidators');

const router = express.Router();

router.use(authMiddleware, authorizeRoles('USER', 'ADMIN'));

router.get('/overview', userLibraryController.getOverview);
router.get('/favourites', userLibraryController.getFavourites);
router.post('/favourites', validateRequest(validateTrackSnapshot), userLibraryController.addFavourite);
router.delete('/favourites/:spotifyId', validateRequest(validateFavouriteId), userLibraryController.removeFavourite);
router.get('/history', validateRequest(validateHistoryPagination), userLibraryController.getListeningHistory);
router.delete('/history', userLibraryController.clearListeningHistory);
router.post('/history', validateRequest(validateTrackSnapshot), userLibraryController.recordListening);

module.exports = router;
