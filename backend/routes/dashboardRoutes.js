const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const { authMiddleware } = require('../middleware/authMiddleware');

// Route definitions for dashboard summaries - protected
router.get('/summary', authMiddleware, dashboardController.getDashboardSummary);
router.get('/activity-feed', authMiddleware, dashboardController.getActivityFeed);

module.exports = router;
