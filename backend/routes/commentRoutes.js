const express = require('express');
const router = express.Router();
const commentController = require('../controllers/commentController');
const { authMiddleware } = require('../middleware/authMiddleware');

// Protected comments endpoints
router.get('/', authMiddleware, commentController.getComments);
router.post('/', authMiddleware, commentController.createComment);

module.exports = router;
