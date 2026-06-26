const { Project } = require('../models/projectModel');
const Customer = require('../models/customerModel');
const AuditLog = require('../models/auditLogModel');
const Notification = require('../models/notificationModel');
const Deliverable = require('../models/deliverableModel');
const Review = require('../models/reviewModel');
const Workflow = require('../models/workflowModel');
const Comment = require('../models/commentModel');
const path = require('path');
const fs = require('fs');
const archiver = require('archiver');

// Helper to identify client roles
const isClientRole = (role) => {
  return role === 'CLIENT' || role === 'CLIENT_COORDINATOR' || role === 'CLIENT_REVIEWER';
};

// Status workflow transition validation
const isValidTransition = (current, next) => {
  if (current === next) return true;
  switch (current) {
    case 'Pending':
      return next === 'In Progress';
    case 'In Progress':
      return next === 'Ready For Review';
    case 'Ready For Review':
      return next === 'Approved' || next === 'Revision Required';
    case 'Revision Required':
      return next === 'In Progress';
    case 'Approved':
      return false; // Approved is terminal
    default:
      return false;
  }
};

const projectController = {
  // Get all projects with search/filters (clients are locked to their own clientName)
  getProjects: async (req, res, next) => {
    try {
      const { search, status } = req.query;
      let { clientName } = req.query;

      // Security check: Clients can only see their assigned projects
      if (isClientRole(req.user.role)) {
        clientName = req.user.clientName;
      }

      let projects = await Project.findAll({ search, status, clientName });
      
      // Scoping for Team Members: Only see projects they are assigned to
      if (req.user.role === 'TEAM_MEMBER') {
        projects = projects.filter(p => {
          if (!p.assignedTeam) return false;
          try {
            const team = JSON.parse(p.assignedTeam);
            return team.includes(req.user.username);
          } catch {
            return p.assignedTeam.includes(req.user.username);
          }
        });
      }

      // Strict role separation: Clients should never receive internal team notes
      if (isClientRole(req.user.role)) {
        projects.forEach(p => {
          delete p.internalNotes;
        });
      }
      
      res.status(200).json(projects);
    } catch (err) {
      next(err);
    }
  },

  // Get project by ID along with its audit logs, reviews history, and dynamic stages progress
  getProjectById: async (req, res, next) => {
    try {
      const { id } = req.params;
      const project = await Project.findById(id);

      if (!project) {
        return res.status(404).json({ error: 'Project not found.' });
      }

      // Security check: Clients can only access their own projects
      if (isClientRole(req.user.role) && project.clientName !== req.user.clientName) {
        return res.status(403).json({ error: 'Forbidden. You do not have access to this project.' });
      }

      // Security check: Team Members can only access assigned projects
      if (req.user.role === 'TEAM_MEMBER') {
        let isTeamAssigned = false;
        if (project.assignedTeam) {
          try {
            const team = JSON.parse(project.assignedTeam);
            isTeamAssigned = team.includes(req.user.username);
          } catch {
            isTeamAssigned = project.assignedTeam.includes(req.user.username);
          }
        }
        if (!isTeamAssigned) {
          return res.status(403).json({ error: 'Forbidden. You are not assigned to this project.' });
        }
      }

      // Strict role separation: Clients should never receive internal notes
      if (isClientRole(req.user.role)) {
        delete project.internalNotes;
      }

      const [auditLogs, reviews, stagesProgress] = await Promise.all([
        AuditLog.findByProjectId(id),
        Review.findByProjectId(id),
        Workflow.getProjectStages(id)
      ]);

      res.status(200).json({
        project,
        auditLogs,
        reviews,
        stagesProgress
      });
    } catch (err) {
      next(err);
    }
  },

  // Create a new project (Admin/Super Admin only)
  createProject: async (req, res, next) => {
    try {
      const { projectName, clientName, notes, deadline, priority, coordinatorId, assignedTeam, estimatedDelivery } = req.body;
      const trimmedClient = clientName ? clientName.trim() : '';

      const isAuthorized = req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN';
      if (!isAuthorized) {
        return res.status(403).json({ error: 'Only administrators can create projects.' });
      }

      // Ensure client exists
      let customer = await Customer.findByName(trimmedClient);
      if (!customer) {
        customer = await Customer.create({
          clientName: trimmedClient,
          email: '',
          phone: ''
        });
      }

      // Create Project
      const projectId = await Project.create({
        projectName,
        clientName: trimmedClient,
        notes,
        deadline,
        priority,
        coordinatorId,
        assignedTeam,
        estimatedDelivery
      });

      // Initialize customizable workflow stages for the project
      await Workflow.initProjectStages(projectId);

      // Create initial audit logs (with Notification Timeline Event)
      await AuditLog.create(projectId, 'Event: Project Created');
      await AuditLog.create(projectId, `Project created with client '${trimmedClient}' by ${req.user.username}`);

      // Create system notification for admin
      await Notification.create({
        projectId,
        message: `New project '${projectName}' created for client '${trimmedClient}'.`,
        type: 'info',
        recipient: 'admin'
      });

      // Create system notification for client if deadline is set
      if (deadline) {
        await Notification.create({
          projectId,
          message: `Welcome! New project '${projectName}' has been scheduled. Expected deadline: ${deadline}.`,
          type: 'info',
          recipient: trimmedClient
        });
      }

      res.status(201).json({
        message: 'Project created successfully',
        projectId
      });
    } catch (err) {
      next(err);
    }
  },

  // Update complete project detail
  updateProject: async (req, res, next) => {
    try {
      const { id } = req.params;
      const { 
        projectName, 
        clientName, 
        colourGrading, 
        audioMix, 
        subtitle, 
        formatConversion, 
        clientSignoff, 
        notes,
        deadline,
        status,
        internalNotes,
        priority,
        coordinatorId,
        assignedTeam,
        estimatedDelivery,
        actualDelivery,
        revisionCount
      } = req.body;
      const trimmedClient = clientName ? clientName.trim() : '';

      const isAuthorized = req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN';
      if (!isAuthorized) {
        return res.status(403).json({ error: 'Only administrators can update projects.' });
      }

      // 1. Check if project exists
      const currentProject = await Project.findById(id);
      if (!currentProject) {
        return res.status(404).json({ error: 'Project not found.' });
      }

      // 2. Validate status transitions
      if (status && status !== currentProject.status) {
        if (!isValidTransition(currentProject.status, status)) {
          return res.status(400).json({ 
            error: `Invalid status workflow jump: Cannot transition from '${currentProject.status}' to '${status}'.` 
          });
        }
      }

      // Convert variables to 0 or 1 for consistent comparison and storage
      const cg = colourGrading ? 1 : 0;
      const am = audioMix ? 1 : 0;
      const sub = subtitle ? 1 : 0;
      const fc = formatConversion ? 1 : 0;
      const so = clientSignoff ? 1 : 0;

      // 3. Ensure client exists
      let customer = await Customer.findByName(trimmedClient);
      if (!customer) {
        await Customer.create({ clientName: trimmedClient, email: '', phone: '' });
      }

      const finalStatus = status || currentProject.status;

      // 4. Perform Update
      const result = await Project.update(id, {
        projectName,
        clientName: trimmedClient,
        colourGrading: cg,
        audioMix: am,
        subtitle: sub,
        formatConversion: fc,
        clientSignoff: so,
        notes,
        deadline,
        status: finalStatus,
        internalNotes,
        priority,
        coordinatorId,
        assignedTeam,
        estimatedDelivery,
        actualDelivery,
        revisionCount
      });

      // 5. Track Changes and Log to Audit History
      const changes = [];
      if (currentProject.projectName !== projectName) {
        changes.push(`Updated project title from '${currentProject.projectName}' to '${projectName}'`);
      }
      if (currentProject.clientName !== trimmedClient) {
        changes.push(`Changed client from '${currentProject.clientName}' to '${trimmedClient}'`);
      }
      if (currentProject.colourGrading !== cg) {
        changes.push(cg === 1 ? 'Event: Milestone Completed - Colour Grading' : 'Reverted Colour Grading to Pending');
      }
      if (currentProject.audioMix !== am) {
        changes.push(am === 1 ? 'Event: Milestone Completed - Audio Mix' : 'Reverted Audio Mix to Pending');
      }
      if (currentProject.subtitle !== sub) {
        changes.push(sub === 1 ? 'Event: Milestone Completed - Subtitles' : 'Reverted Subtitles to Pending');
      }
      if (currentProject.formatConversion !== fc) {
        changes.push(fc === 1 ? 'Event: Milestone Completed - Format Conversion' : 'Reverted Format Conversion to Pending');
      }
      if (currentProject.clientSignoff !== so) {
        changes.push(so === 1 ? 'Completed Client Sign-off' : 'Reverted Client Sign-off to Pending');
      }
      if (currentProject.notes !== notes) {
        changes.push('Updated project notes');
      }
      if (currentProject.deadline !== deadline) {
        changes.push(`Updated deadline from '${currentProject.deadline || 'N/A'}' to '${deadline || 'N/A'}'`);
        // Notify client about deadline change
        await Notification.create({
          projectId: id,
          message: `Deadline Update: Project '${projectName}' deadline is now scheduled for ${deadline || 'N/A'}.`,
          type: 'warning',
          recipient: trimmedClient
        });
      }

      // Log status changes
      if (currentProject.status !== finalStatus) {
        if (finalStatus === 'In Progress') {
          changes.push('Event: Project In Progress');
        } else if (finalStatus === 'Ready For Review') {
          changes.push('Event: Ready For Review');
        }
        changes.push(`Project status updated from '${currentProject.status}' to '${finalStatus}'`);
      }

      // Notify team members when assigned
      const fAssignedTeam = assignedTeam !== undefined ? (typeof assignedTeam === 'object' ? JSON.stringify(assignedTeam) : assignedTeam) : currentProject.assignedTeam;
      if (currentProject.assignedTeam !== fAssignedTeam && fAssignedTeam) {
        try {
          const team = typeof fAssignedTeam === 'string' ? JSON.parse(fAssignedTeam) : fAssignedTeam;
          if (Array.isArray(team)) {
            for (const member of team) {
              await Notification.create({
                projectId: id,
                message: `Project Assigned: You have been assigned to project '${projectName}'.`,
                type: 'info',
                recipient: member
              });
            }
          }
        } catch (e) {
          if (typeof fAssignedTeam === 'string') {
            const team = fAssignedTeam.split(',').map(t => t.trim());
            for (const member of team) {
              await Notification.create({
                projectId: id,
                message: `Project Assigned: You have been assigned to project '${projectName}'.`,
                type: 'info',
                recipient: member
              });
            }
          }
        }
      }

      // Save all audit logs
      for (const change of changes) {
        await AuditLog.create(id, change);
      }

      res.status(200).json({
        message: 'Project updated successfully',
        status: finalStatus
      });
    } catch (err) {
      next(err);
    }
  },

  // Patch a single checklist field (Admins only)
  patchProjectStatus: async (req, res, next) => {
    try {
      const { id } = req.params;
      const { field, value } = req.body;

      if (req.user.role !== 'ADMIN') {
        return res.status(403).json({ error: 'Only DigiQuest producers can toggle internal delivery checklist items.' });
      }

      const currentProject = await Project.findById(id);
      if (!currentProject) {
        return res.status(404).json({ error: 'Project not found.' });
      }

      const valInt = value ? 1 : 0;

      // Perform patch
      const result = await Project.patchField(id, field, valInt, currentProject);

      const fieldNamesFormatted = {
        colourGrading: 'Colour Grading',
        audioMix: 'Audio Mix',
        subtitle: 'Subtitles',
        formatConversion: 'Format Conversion',
        clientSignoff: 'Client Sign-off'
      };
      const fieldName = fieldNamesFormatted[field] || field;

      // Write Milestone completion event or reversion
      if (valInt === 1) {
        await AuditLog.create(id, `Event: Milestone Completed - ${fieldName}`);
        await AuditLog.create(id, `Checklist item completed: ${fieldName} by ${req.user.username}`);
      } else {
        await AuditLog.create(id, `Checklist item reverted: ${fieldName} to Pending by ${req.user.username}`);
      }

      res.status(200).json({
        message: `Field ${field} updated successfully`,
        status: currentProject.status
      });
    } catch (err) {
      next(err);
    }
  },

  // Client Approve Action
  approveProject: async (req, res, next) => {
    try {
      const { id } = req.params;
      const { comments, approverName, approverDesignation, signature, rating, surveyFeedback } = req.body;

      const project = await Project.findById(id);
      if (!project) {
        return res.status(404).json({ error: 'Project not found.' });
      }

      // Enforce project ownership for all client roles
      if (isClientRole(req.user.role) && project.clientName !== req.user.clientName) {
        return res.status(403).json({ error: 'Forbidden. You do not own this project.' });
      }

      // Block Client Reviewers from final sign-off approval
      if (req.user.role === 'CLIENT_REVIEWER') {
        return res.status(403).json({ error: 'Forbidden. Client Reviewers are not authorized to perform final project sign-off.' });
      }

      // Status check
      if (project.status !== 'Ready For Review') {
        return res.status(400).json({ error: 'Only projects in Ready For Review status can be approved.' });
      }

      const approvalTime = new Date().toISOString();

      // Update project with final approval certificate info + rating + signature
      await Project.update(id, {
        projectName: project.projectName,
        clientName: project.clientName,
        colourGrading: project.colourGrading,
        audioMix: project.audioMix,
        subtitle: project.subtitle,
        formatConversion: project.formatConversion,
        clientSignoff: 1,
        notes: project.notes,
        deadline: project.deadline,
        status: 'Approved',
        approverName: approverName || req.user.username,
        approverDesignation: approverDesignation || 'Client Coordinator',
        approvalSignature: signature || null,
        approvalRating: rating || null,
        approvalFeedback: surveyFeedback || null,
        approvalTimestamp: approvalTime
      });

      // Insert Review record
      await Review.create({
        projectId: id,
        reviewerName: approverName || req.user.username,
        action: 'Approved',
        comments: comments || surveyFeedback || 'Approved & Signed off'
      });

      // Create Audit Logs (Notification Timeline Events)
      await AuditLog.create(id, 'Event: Client Approved');
      await AuditLog.create(id, `Client Approval Sign-off completed by ${approverName || req.user.username} (${approverDesignation || 'Client Coordinator'}). Rating: ${rating || 5}/5 stars.`);

      // Create System Notifications
      await Notification.create({
        projectId: id,
        message: `Client Approved Project: '${project.projectName}' has been approved and signed off by ${project.clientName}. Rating: ${rating || 5}/5 stars.`,
        type: 'success',
        recipient: 'admin'
      });

      await Notification.create({
        projectId: id,
        message: `Success: You have approved and signed off on project '${project.projectName}'.`,
        type: 'success',
        recipient: project.clientName
      });

      res.status(200).json({ message: 'Project approved successfully.' });
    } catch (err) {
      next(err);
    }
  },

  // Client Reject / Request Revisions Action
  rejectProject: async (req, res, next) => {
    try {
      const { id } = req.params;
      const { comments, category } = req.body;
      const selectedCategory = category || 'Other';

      if (!comments || !comments.trim()) {
        return res.status(400).json({ error: 'A revision comment is required to request changes.' });
      }

      const project = await Project.findById(id);
      if (!project) {
        return res.status(404).json({ error: 'Project not found.' });
      }

      // Enforce project ownership for all client roles
      if (isClientRole(req.user.role) && project.clientName !== req.user.clientName) {
        return res.status(403).json({ error: 'Forbidden. You do not own this project.' });
      }

      // Status check
      if (project.status !== 'Ready For Review') {
        return res.status(400).json({ error: 'Only projects in Ready For Review status can request revisions.' });
      }

      // Update project
      await Project.update(id, {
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

      // Insert Review record
      await Review.create({
        projectId: id,
        reviewerName: req.user.username,
        action: 'Rejected',
        comments: comments.trim()
      });

      // Insert Comment record to list on the timeline
      await Comment.create({
        projectId: id,
        author: req.user.username,
        role: 'client',
        content: comments.trim(),
        category: selectedCategory,
        isRevisionRequest: 1
      });

      // Create Audit Logs (Notification Timeline Events)
      await AuditLog.create(id, 'Event: Revision Requested');
      await AuditLog.create(id, `Revision Requested: Revisions requested by ${req.user.username}. Category: ${selectedCategory}. Feedback: "${comments.trim()}"`);

      // Create System Notifications
      await Notification.create({
        projectId: id,
        message: `Client Requested Revision: '${project.projectName}' requires changes in ${selectedCategory}. Feedback: "${comments.trim()}"`,
        type: 'danger',
        recipient: 'admin'
      });

      await Notification.create({
        projectId: id,
        message: `Revision Requested: Revision details submitted for project '${project.projectName}'.`,
        type: 'info',
        recipient: project.clientName
      });

      res.status(200).json({ message: 'Revision feedback submitted successfully.' });
    } catch (err) {
      next(err);
    }
  },

  // Get project deliverables list
  getDeliverables: async (req, res, next) => {
    try {
      const { id } = req.params;
      const project = await Project.findById(id);
      if (!project) {
        return res.status(404).json({ error: 'Project not found.' });
      }

      // Security check
      if (isClientRole(req.user.role) && project.clientName !== req.user.clientName) {
        return res.status(403).json({ error: 'Forbidden. Access to this project deliverables is restricted.' });
      }

      let list = await Deliverable.findByProjectId(id);

      // Clients should never see deleted deliverables
      if (isClientRole(req.user.role)) {
        list = list.filter(d => d.status !== 'Deleted');
      }

      res.status(200).json(list);
    } catch (err) {
      next(err);
    }
  },

  // Upload deliverable metadata + file (Admin/Super Admin only)
  uploadDeliverable: async (req, res, next) => {
    try {
      const { id } = req.params;
      const { type } = req.body;
      
      const project = await Project.findById(id);
      if (!project) {
        return res.status(404).json({ error: 'Project not found.' });
      }

      const isAuthorized = req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN';
      if (!isAuthorized) {
        return res.status(403).json({ error: 'Only administrators can upload deliverables.' });
      }

      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded.' });
      }

      const originalName = req.file.originalname;
      const filePath = req.file.filename;

      // Calculate versioning dynamically based on fileName
      const latestVer = await Deliverable.getLatestVersion(id, originalName);
      const nextVer = latestVer + 1;

      // Insert deliverable
      const newDeliverableId = await Deliverable.create({
        projectId: id,
        fileName: originalName,
        filePath: filePath,
        versionNumber: nextVer,
        uploadedBy: req.user.username,
        type: type || 'Preview',
        status: 'Active'
      });

      // Mark previous versions of same file as Replaced
      await Deliverable.markPreviousVersionsReplaced(id, originalName, newDeliverableId);

      // Audit logs
      await AuditLog.create(id, `Uploaded deliverable: ${originalName} (v${nextVer}) [${type || 'Preview'}]`);
      await AuditLog.create(id, `File deliverable ${originalName} (v${nextVer}) uploaded by admin user ${req.user.username}`);

      // Notify Client
      await Notification.create({
        projectId: id,
        message: `New Deliverables Uploaded: File '${originalName}' (v${nextVer}) has been uploaded to project '${project.projectName}'.`,
        type: 'success',
        recipient: project.clientName
      });

      res.status(201).json({ message: 'Deliverable uploaded successfully.', version: nextVer });
    } catch (err) {
      next(err);
    }
  },

  // Soft delete a deliverable (Admin/Super Admin only)
  deleteDeliverable: async (req, res, next) => {
    try {
      const { id, deliverableId } = req.params;
      const project = await Project.findById(id);
      if (!project) {
        return res.status(404).json({ error: 'Project not found.' });
      }

      const isAuthorized = req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN';
      if (!isAuthorized) {
        return res.status(403).json({ error: 'Only administrators can manage deliverables.' });
      }

      const deliverable = await Deliverable.findById(deliverableId);
      if (!deliverable || deliverable.projectId !== parseInt(id, 10)) {
        return res.status(404).json({ error: 'Deliverable not found.' });
      }

      await Deliverable.updateStatus(deliverableId, 'Deleted');

      // Audit logs
      await AuditLog.create(id, `Deleted deliverable: ${deliverable.fileName} (v${deliverable.versionNumber}) by ${req.user.username}`);

      res.status(200).json({ message: 'Deliverable deleted successfully.' });
    } catch (err) {
      next(err);
    }
  },

  // Secure download deliverable file
  downloadDeliverable: async (req, res, next) => {
    try {
      const { id, deliverableId } = req.params;
      const project = await Project.findById(id);
      if (!project) {
        return res.status(404).json({ error: 'Project not found.' });
      }

      // Access restriction
      if (req.user.role === 'CLIENT' && project.clientName !== req.user.clientName) {
        return res.status(403).json({ error: 'Forbidden. You do not have permissions to download this file.' });
      }

      const deliverable = await Deliverable.findById(deliverableId);
      if (!deliverable || deliverable.projectId !== parseInt(id, 10)) {
        return res.status(404).json({ error: 'Deliverable not found.' });
      }

      const persistentDir = path.join(__dirname, '../persistent-data');
      const uploadsDir = fs.existsSync(persistentDir)
        ? path.join(persistentDir, 'uploads')
        : path.join(__dirname, '../uploads');
      const fullPath = path.join(uploadsDir, deliverable.filePath);
      if (!fs.existsSync(fullPath)) {
        return res.status(404).json({ error: 'Physical deliverable file not found on disk.' });
      }

      // Stream download to client securely and log event
      res.download(fullPath, deliverable.fileName, async (err) => {
        if (!err) {
          await AuditLog.create(id, `Downloaded deliverable: ${deliverable.fileName} (v${deliverable.versionNumber}) by ${req.user.username}`);
        }
      });
    } catch (err) {
      next(err);
    }
  },

  // Download all deliverables as a ZIP package
  downloadAllDeliverables: async (req, res, next) => {
    try {
      const { id } = req.params;
      const project = await Project.findById(id);
      if (!project) {
        return res.status(404).json({ error: 'Project not found.' });
      }

      // Security check
      if (req.user.role === 'CLIENT' && project.clientName !== req.user.clientName) {
        return res.status(403).json({ error: 'Forbidden. Access to this project deliverables is restricted.' });
      }

      const list = await Deliverable.findByProjectId(id);
      if (!list || list.length === 0) {
        return res.status(400).json({ error: 'No deliverables found for this project.' });
      }

      // Filter to include only the latest version of each unique file name
      const latestDeliverables = Object.values(
        list.reduce((acc, curr) => {
          if (!acc[curr.fileName] || acc[curr.fileName].versionNumber < curr.versionNumber) {
            acc[curr.fileName] = curr;
          }
          return acc;
        }, {})
      );

      // Initialize archiver
      const archive = archiver('zip', {
        zlib: { level: 9 }
      });

      archive.on('error', (err) => {
        throw err;
      });

      // Set headers
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename=project-${project.projectName.replace(/\s+/g, '_')}-deliverables.zip`);

      // Pipe archive data to response
      archive.pipe(res);

      // Append files
      const persistentDir = path.join(__dirname, '../persistent-data');
      const uploadsDir = fs.existsSync(persistentDir)
        ? path.join(persistentDir, 'uploads')
        : path.join(__dirname, '../uploads');
      for (const item of latestDeliverables) {
        const fileLoc = path.join(uploadsDir, item.filePath);
        if (fs.existsSync(fileLoc)) {
          archive.file(fileLoc, { name: item.fileName });
        }
      }

      // Finalize ZIP
      await archive.finalize();

      // Log download event
      await AuditLog.create(id, `Downloaded all deliverables ZIP package by ${req.user.username}`);
    } catch (err) {
      next(err);
    }
  },

  // Delete project
  deleteProject: async (req, res, next) => {
    try {
      const { id } = req.params;
      const project = await Project.findById(id);

      if (!project) {
        return res.status(404).json({ error: 'Project not found.' });
      }

      if (req.user.role !== 'ADMIN') {
        return res.status(403).json({ error: 'Only administrators can delete projects.' });
      }

      await Project.delete(id);

      // Notify delete
      await Notification.create({
        projectId: null,
        message: `Project '${project.projectName}' has been deleted.`,
        type: 'danger',
        recipient: 'admin'
      });

      res.status(200).json({
        message: 'Project deleted successfully'
      });
    } catch (err) {
      next(err);
    }
  }
};

module.exports = projectController;
