const Comment = require('../models/commentModel');
const { Project } = require('../models/projectModel');
const Notification = require('../models/notificationModel');
const AuditLog = require('../models/auditLogModel');

const commentController = {
  // Get all comments for a project with client ownership verification
  getComments: async (req, res, next) => {
    try {
      const { projectId } = req.query;
      if (!projectId) {
        return res.status(400).json({ error: 'projectId is required.' });
      }

      const project = await Project.findById(projectId);
      if (!project) {
        return res.status(404).json({ error: 'Project not found.' });
      }

      // Security check: Client can only view comments on their own projects
      if (req.user.role === 'CLIENT' && project.clientName !== req.user.clientName) {
        return res.status(403).json({ error: 'Forbidden. You do not have access to this project comments.' });
      }

      const comments = await Comment.findAllByProjectId(projectId);
      res.status(200).json(comments);
    } catch (err) {
      next(err);
    }
  },

  // Create a new comment resolving user session info directly
  createComment: async (req, res, next) => {
    try {
      const { projectId, content, parentId, category, isRevisionRequest } = req.body;
      if (!projectId || !content) {
        return res.status(400).json({ error: 'projectId and content are required.' });
      }

      const project = await Project.findById(projectId);
      if (!project) {
        return res.status(404).json({ error: 'Project not found.' });
      }

      // Security check: Client can only comment on their own projects
      if (req.user.role === 'CLIENT' && project.clientName !== req.user.clientName) {
        return res.status(403).json({ error: 'Forbidden. You do not have access to comment on this project.' });
      }

      const author = req.user.username;
      const role = req.user.role.toLowerCase(); // client / admin

      const newComment = await Comment.create({ 
        projectId, 
        author, 
        role, 
        content,
        parentId: parentId || null,
        category: category || null,
        isRevisionRequest: isRevisionRequest ? 1 : 0
      });

      // Business Rule: Client revision request automatically transitions status
      if (isRevisionRequest) {
        // Update status to 'Revision Required' and clear clientSignoff (revert signoff check if set)
        await Project.update(projectId, {
          projectName: project.projectName,
          clientName: project.clientName,
          colourGrading: project.colourGrading,
          audioMix: project.audioMix,
          subtitle: project.subtitle,
          formatConversion: project.formatConversion,
          clientSignoff: 0,
          notes: project.notes,
          deadline: project.deadline,
          status: 'Revision Required'
        });

        // Audit logs
        await AuditLog.create(projectId, 'Event: Revision Requested');
        await AuditLog.create(projectId, `Revision Requested: Revisions requested by client coordinator ${author}. Category: ${category || 'Other'}. Feedback: "${content.trim()}"`);

        // Notification for admin
        await Notification.create({
          projectId,
          message: `Client Requested Revision: '${project.projectName}' requires changes in '${category || 'Other'}'. Feedback: "${content.trim()}"`,
          type: 'danger',
          recipient: 'admin'
        });
        
        // Notification for client
        await Notification.create({
          projectId,
          message: `Revision Requested: Revision details submitted for project '${project.projectName}'.`,
          type: 'info',
          recipient: project.clientName
        });
      } else {
        // Notification and Threading Flow
        if (parentId) {
          // It's a reply
          const parent = await Comment.findById(parentId);
          if (parent) {
            const parentRole = parent.role.toLowerCase();
            // If admin replies to client feedback, notify client
            if (role === 'admin' && parentRole === 'client') {
              await Notification.create({
                projectId,
                message: `New Reply: Producer ${author} replied to your feedback on '${project.projectName}'.`,
                type: 'info',
                recipient: project.clientName
              });
            } 
            // If client replies to admin feedback, notify admin
            else if (role === 'client' && parentRole === 'admin') {
              await Notification.create({
                projectId,
                message: `New Reply: Client ${author} replied to your feedback on '${project.projectName}'.`,
                type: 'info',
                recipient: 'admin'
              });
            }
          }
        } else {
          // Standard comment (no parentId, not a revision request)
          if (role === 'client') {
            await Notification.create({
              projectId,
              message: `Client Comment: Client coordinator ${author} left feedback on '${project.projectName}': "${content.substring(0, 40)}${content.length > 40 ? '...' : ''}"`,
              type: 'info',
              recipient: 'admin'
            });
          } else if (role === 'admin') {
            await Notification.create({
              projectId,
              message: `Producer Comment: Producer ${author} left feedback on '${project.projectName}': "${content.substring(0, 40)}${content.length > 40 ? '...' : ''}"`,
              type: 'info',
              recipient: project.clientName
            });
          }
        }
      }

      res.status(201).json(newComment);
    } catch (err) {
      next(err);
    }
  }
};

module.exports = commentController;
