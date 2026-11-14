// Links my controllers to index.js

const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');
const validateRequest = require('../validators/validateRequest');
const {
  validateLogin,
  validatePasswordChange,
  validateProfileUpdate,
  validateRegistration,
} = require('../validators/authValidators');

router.post('/register', validateRequest(validateRegistration), authController.register);
router.post('/login', validateRequest(validateLogin), authController.login);
router.post('/logout', authMiddleware, authController.logout);

router.get('/me', authMiddleware, authController.getProfile);
router.patch('/me', authMiddleware, validateRequest(validateProfileUpdate), authController.updateProfile);
router.patch('/me/password', authMiddleware, validateRequest(validatePasswordChange), authController.changePassword);

module.exports = router;
