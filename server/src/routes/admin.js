const express = require('express');
const adminController = require('../controllers/adminController');
const authMiddleware = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');
const validateRequest = require('../validators/validateRequest');
const {
  validateAdminPagination,
  validateAdminRange,
  validateAdminUserId,
  validateAdminUserStatus,
} = require('../validators/adminValidators');

const router = express.Router();

router.use(authMiddleware, authorizeRoles('ADMIN'));

router.get('/overview', validateRequest(validateAdminRange), adminController.getOverview);
router.get('/analytics', validateRequest(validateAdminRange), adminController.getAnalytics);
router.get('/users', validateRequest(validateAdminPagination), adminController.getUsers);
router.get('/users/:userId', validateRequest(validateAdminUserId), adminController.getUserDetails);
router.get('/users/:userId/favourites', validateRequest(validateAdminUserId), validateRequest(validateAdminPagination), adminController.getUserFavourites);
router.get('/users/:userId/playlists', validateRequest(validateAdminUserId), validateRequest(validateAdminPagination), adminController.getUserPlaylists);
router.patch('/users/:userId/status', validateRequest(validateAdminUserId), validateRequest(validateAdminUserStatus), adminController.updateUserStatus);
router.delete('/users/:userId', validateRequest(validateAdminUserId), adminController.deleteUser);
router.get('/activity', validateRequest(validateAdminPagination), adminController.getActivity);

module.exports = router;
