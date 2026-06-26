const Workflow = require('../models/workflowModel');
const AuditLog = require('../models/auditLogModel');
const { Project } = require('../models/projectModel');

const workflowController = {
  // Get all active workflow stages globally
  getStages: async (req, res, next) => {
    try {
      const list = await Workflow.getStages();
      res.status(200).json(list);
    } catch (err) {
      next(err);
    }
  },

  // Create a new stage (Super Admin only)
  createStage: async (req, res, next) => {
    try {
      const { name } = req.body;
      if (!name || name.trim() === '') {
        return res.status(400).json({ error: 'Stage name is required.' });
      }

      const stages = await Workflow.getStages();
      const nextIndex = stages.length > 0 ? Math.max(...stages.map(s => s.orderIndex)) + 1 : 1;

      const newStageId = await Workflow.createStage(name.trim(), nextIndex);
      res.status(201).json({ message: 'Workflow stage created.', stageId: newStageId });
    } catch (err) {
      next(err);
    }
  },

  // Rename a stage (Super Admin only)
  renameStage: async (req, res, next) => {
    try {
      const { id } = req.params;
      const { name } = req.body;
      if (!name || name.trim() === '') {
        return res.status(400).json({ error: 'Stage name is required.' });
      }

      const stages = await Workflow.getStages();
      const target = stages.find(s => s.id === parseInt(id, 10));
      if (!target) {
        return res.status(404).json({ error: 'Stage not found.' });
      }

      await Workflow.updateStage(id, name.trim(), target.orderIndex);
      res.status(200).json({ message: 'Workflow stage renamed.' });
    } catch (err) {
      next(err);
    }
  },

  // Delete a stage (Super Admin only)
  deleteStage: async (req, res, next) => {
    try {
      const { id } = req.params;
      await Workflow.deleteStage(id);
      res.status(200).json({ message: 'Workflow stage deleted.' });
    } catch (err) {
      next(err);
    }
  },

  // Reorder stages list (Super Admin only)
  reorderStages: async (req, res, next) => {
    try {
      const { stages } = req.body; // array of { id, orderIndex }
      if (!stages || !Array.isArray(stages)) {
        return res.status(400).json({ error: 'Stages array is required.' });
      }

      for (const item of stages) {
        const list = await Workflow.getStages();
        const found = list.find(s => s.id === item.id);
        if (found) {
          await Workflow.updateStage(item.id, found.name, item.orderIndex);
        }
      }

      res.status(200).json({ message: 'Workflow stages reordered.' });
    } catch (err) {
      next(err);
    }
  },

  // Fetch project stage progress list
  getProjectStagesProgress: async (req, res, next) => {
    try {
      const { projectId } = req.params;
      const list = await Workflow.getProjectStages(projectId);
      res.status(200).json(list);
    } catch (err) {
      next(err);
    }
  },

  // Update a single project stage progress status
  updateProjectStageProgress: async (req, res, next) => {
    try {
      const { projectId } = req.params;
      const { stageId, status } = req.body;

      if (!stageId || !status) {
        return res.status(400).json({ error: 'stageId and status are required.' });
      }

      // Permissions: ONLY admin and assigned team members can toggle
      const project = await Project.findById(projectId);
      if (!project) {
        return res.status(404).json({ error: 'Project not found.' });
      }

      const isUserAdmin = req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN';
      let isTeamAssigned = false;
      if (project.assignedTeam) {
        try {
          const team = JSON.parse(project.assignedTeam);
          isTeamAssigned = team.includes(req.user.username);
        } catch {
          isTeamAssigned = project.assignedTeam.includes(req.user.username);
        }
      }

      if (!isUserAdmin && !isTeamAssigned) {
        return res.status(403).json({ error: 'Access denied: You are not assigned to this project.' });
      }

      // Fetch target stage info
      const allStages = await Workflow.getStages();
      const targetStage = allStages.find(s => s.id === parseInt(stageId, 10));
      if (!targetStage) {
        return res.status(404).json({ error: 'Workflow stage not found.' });
      }

      await Workflow.updateProjectStageProgress(projectId, stageId, status, req.user.username);
      
      // Perform legacy sync & fetch new status
      const syncResult = await Workflow.syncProjectLegacyChecklist(projectId);

      // Log milestone to audit history
      if (status === 'Completed') {
        await AuditLog.create(projectId, `Event: Milestone Completed - ${targetStage.name}`);
        await AuditLog.create(projectId, `Stage completed: '${targetStage.name}' by ${req.user.username}`);
      } else {
        await AuditLog.create(projectId, `Stage reverted: '${targetStage.name}' to Pending by ${req.user.username}`);
      }

      res.status(200).json({
        message: 'Project stage updated successfully.',
        projectStatus: syncResult.status,
        checklist: syncResult.checklist
      });
    } catch (err) {
      next(err);
    }
  }
};

module.exports = workflowController;
