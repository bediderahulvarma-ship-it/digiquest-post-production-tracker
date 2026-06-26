const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authMiddleware, authorize } = require('../middleware/authMiddleware');

// Public login endpoint
router.post('/login', userController.login);

// Protected endpoints
router.get('/me', authMiddleware, userController.getMe);
router.post('/create-client', authMiddleware, authorize('ADMIN'), userController.createClientUser);

// Phase 2 User Management
router.get('/', authMiddleware, authorize(['SUPER_ADMIN', 'ADMIN']), userController.getUsers);
router.post('/', authMiddleware, authorize(['SUPER_ADMIN', 'ADMIN']), userController.createUser);
router.delete('/:id', authMiddleware, authorize(['SUPER_ADMIN', 'ADMIN']), userController.deleteUser);

module.exports = router;
