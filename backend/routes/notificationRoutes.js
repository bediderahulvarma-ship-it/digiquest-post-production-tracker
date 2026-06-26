const express = require('express');
const router = Router = express.Router();
const notificationController = require('../controllers/notificationController');
const { authMiddleware } = require('../middleware/authMiddleware');

// Protected notification endpoints
router.get('/', authMiddleware, notificationController.getNotifications);
router.patch('/:id/read', authMiddleware, notificationController.markAsRead);
router.post('/read-all', authMiddleware, notificationController.markAllRead);
router.delete('/:id', authMiddleware, notificationController.deleteNotification);

module.exports = router;
