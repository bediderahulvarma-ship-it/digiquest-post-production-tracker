const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authMiddleware, authorize } = require('../middleware/authMiddleware');

// Public login endpoint
router.post('/login', userController.login);

// Protected endpoints
router.get('/me', authMiddleware, userController.getMe);
router.post('/create-client', authMiddleware, authorize('ADMIN'), userController.createClientUser);

module.exports = router;
