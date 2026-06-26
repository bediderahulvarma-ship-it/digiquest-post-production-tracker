const express = require('express');
const router = express.Router();
const commentController = require('../controllers/commentController');
const { authMiddleware } = require('../middleware/authMiddleware');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure multer storage for comment attachments checking persistent storage folder
const getUploadDir = () => {
  const persistentDir = path.join(__dirname, '../persistent-data');
  const targetDir = fs.existsSync(persistentDir)
    ? path.join(persistentDir, 'uploads')
    : path.join(__dirname, '../uploads');
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }
  return targetDir;
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, getUploadDir());
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'comment-attach-' + uniqueSuffix + '-' + file.originalname);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 } // 50MB file size limit
});

// Protected comments endpoints
router.get('/', authMiddleware, commentController.getComments);
router.post('/', authMiddleware, upload.single('attachment'), commentController.createComment);
router.patch('/projects/:projectId/read-all', authMiddleware, commentController.markAllRead);
router.get('/attachment/:commentId/download', authMiddleware, commentController.downloadAttachment);

module.exports = router;
