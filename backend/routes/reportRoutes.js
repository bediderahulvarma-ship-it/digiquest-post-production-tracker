const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { authMiddleware } = require('../middleware/authMiddleware');

// Route definitions for report aggregates - protected
router.get('/summary', authMiddleware, reportController.getReportSummary);

module.exports = router;
