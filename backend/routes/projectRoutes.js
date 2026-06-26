const express = require('express');
const router = express.Router();
const projectController = require('../controllers/projectController');
const { authMiddleware, authorize } = require('../middleware/authMiddleware');
const { 
  validateProjectCreate, 
  validateProjectUpdate, 
  validateProjectPatch 
} = require('../middleware/validationMiddleware');

const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure multer storage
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
    cb(null, uniqueSuffix + '-' + file.originalname);
  }
});

const upload = multer({ 
  storage,
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowed = ['.mov', '.mp4', '.wav', '.pdf', '.srt'];
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Supported types: MOV, MP4, WAV, PDF, SRT.'));
    }
  }
});

// Route definitions for projects - all protected
router.get('/', authMiddleware, projectController.getProjects);
router.get('/:id', authMiddleware, projectController.getProjectById);
router.post('/', authMiddleware, authorize('ADMIN'), validateProjectCreate, projectController.createProject);
router.put('/:id', authMiddleware, authorize('ADMIN'), validateProjectUpdate, projectController.updateProject);
router.patch('/:id/status', authMiddleware, authorize('ADMIN'), validateProjectPatch, projectController.patchProjectStatus);
router.delete('/:id', authMiddleware, authorize('ADMIN'), projectController.deleteProject);

// Client review actions
router.post('/:id/approve', authMiddleware, authorize(['CLIENT', 'CLIENT_COORDINATOR']), projectController.approveProject);
router.post('/:id/reject', authMiddleware, authorize(['CLIENT', 'CLIENT_COORDINATOR', 'CLIENT_REVIEWER']), projectController.rejectProject);

// Deliverables routes
router.get('/:id/deliverables', authMiddleware, projectController.getDeliverables);
router.post('/:id/deliverables', authMiddleware, authorize('ADMIN'), upload.single('file'), projectController.uploadDeliverable);
router.delete('/:id/deliverables/:deliverableId', authMiddleware, authorize('ADMIN'), projectController.deleteDeliverable);
router.get('/:id/deliverables/:deliverableId/download', authMiddleware, projectController.downloadDeliverable);
router.get('/:id/deliverables/download-all', authMiddleware, projectController.downloadAllDeliverables);

module.exports = router;
