const express = require('express');
const router = express.Router();
const workflowController = require('../controllers/workflowController');
const { authMiddleware, authorize } = require('../middleware/authMiddleware');

// Workflow Stages definitions (Global Configurations)
router.get('/stages', authMiddleware, workflowController.getStages);
router.post('/stages', authMiddleware, authorize('SUPER_ADMIN'), workflowController.createStage);
router.put('/stages/:id', authMiddleware, authorize('SUPER_ADMIN'), workflowController.renameStage);
router.delete('/stages/:id', authMiddleware, authorize('SUPER_ADMIN'), workflowController.deleteStage);
router.post('/stages/reorder', authMiddleware, authorize('SUPER_ADMIN'), workflowController.reorderStages);

// Project specific stages progress tracking
router.get('/projects/:projectId/progress', authMiddleware, workflowController.getProjectStagesProgress);
router.post('/projects/:projectId/progress', authMiddleware, authorize(['SUPER_ADMIN', 'ADMIN', 'TEAM_MEMBER']), workflowController.updateProjectStageProgress);

module.exports = router;
