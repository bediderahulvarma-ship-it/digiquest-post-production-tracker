const db = require('../database/db');

// Helper to calculate project status based on checklist items
// 0 = Pending/Not Done, 1 = Completed/Done
const calculateProjectStatus = (cg, am, sub, fc, signoff) => {
  const allCoreDone = (cg === 1 && am === 1 && sub === 1 && fc === 1);
  if (allCoreDone) {
    return signoff === 1 ? 'Approved' : 'Completed';
  }
  return 'Pending';
};

// Helper to dynamically update milestones list status & date
const computeMilestones = (cg, am, sub, fc, signoff, existingMilestonesStr) => {
  let milestones = [];
  try {
    if (existingMilestonesStr) {
      milestones = JSON.parse(existingMilestonesStr);
    } else {
      throw new Error();
    }
  } catch {
    milestones = [
      { id: 1, title: 'Colour Grading Completed', status: 'Pending', date: '' },
      { id: 2, title: 'Audio Mix Rendered', status: 'Pending', date: '' },
      { id: 3, title: 'Subtitles Burn-in validated', status: 'Pending', date: '' },
      { id: 4, title: 'Master Formats Exported', status: 'Pending', date: '' },
      { id: 5, title: 'Distributor Sign-off Received', status: 'Pending', date: '' }
    ];
  }

  const nowStr = new Date().toISOString().split('T')[0];

  const setMilestone = (id, isDone) => {
    const idx = milestones.findIndex(m => m.id === id);
    if (idx !== -1) {
      if (isDone) {
        if (milestones[idx].status !== 'Completed') {
          milestones[idx].status = 'Completed';
          milestones[idx].date = nowStr;
        }
      } else {
        milestones[idx].status = 'Pending';
        milestones[idx].date = '';
      }
    }
  };

  setMilestone(1, cg === 1);
  setMilestone(2, am === 1);
  setMilestone(3, sub === 1);
  setMilestone(4, fc === 1);
  setMilestone(5, signoff === 1);

  return JSON.stringify(milestones);
};

const Project = {
  // Find all projects with optional search, status, and clientName filter
  findAll: (filters = {}) => {
    return new Promise((resolve, reject) => {
      let query = 'SELECT * FROM projects WHERE 1=1';
      const params = [];

      if (filters.search) {
        query += ' AND (projectName LIKE ? OR clientName LIKE ?)';
        const searchTerm = `%${filters.search}%`;
        params.push(searchTerm, searchTerm);
      }

      if (filters.status) {
        query += ' AND status = ?';
        params.push(filters.status);
      }

      if (filters.clientName) {
        query += ' AND clientName = ?';
        params.push(filters.clientName);
      }

      query += ' ORDER BY id DESC';

      db.all(query, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  },

  // Find a project by its primary ID
  findById: (id) => {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM projects WHERE id = ?', [id], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  },

  // Create a new project
  create: (projectData) => {
    const { projectName, clientName, notes, deadline, priority, coordinatorId, assignedTeam, estimatedDelivery } = projectData;
    const initialStatus = 'Pending';
    const initialMilestones = JSON.stringify([
      { id: 1, title: 'Colour Grading Completed', status: 'Pending', date: '' },
      { id: 2, title: 'Audio Mix Rendered', status: 'Pending', date: '' },
      { id: 3, title: 'Subtitles Burn-in validated', status: 'Pending', date: '' },
      { id: 4, title: 'Master Formats Exported', status: 'Pending', date: '' },
      { id: 5, title: 'Distributor Sign-off Received', status: 'Pending', date: '' }
    ]);
    const year = new Date().getFullYear();

    return new Promise((resolve, reject) => {
      // Find count of projects in current year to generate UID
      db.get(
        'SELECT COUNT(*) as count FROM projects WHERE strftime("%Y", createdAt) = ? OR strftime("%Y", datetime("now")) = ?',
        [String(year), String(year)],
        (errCount, rowCount) => {
          const nextNum = (rowCount ? rowCount.count : 0) + 1;
          const padNum = String(nextNum).padStart(3, '0');
          const projectUid = `DQ-${year}-${padNum}`;

          db.run(
            `INSERT INTO projects (projectName, clientName, colourGrading, audioMix, subtitle, formatConversion, clientSignoff, status, notes, deadline, milestones, projectUid, priority, coordinatorId, assignedTeam, estimatedDelivery, createdAt, updatedAt)
             VALUES (?, ?, 0, 0, 0, 0, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', 'localtime'), datetime('now', 'localtime'))`,
            [
              projectName, clientName, initialStatus, notes || null, deadline || null, initialMilestones,
              projectUid, priority || 'Medium', coordinatorId || null, assignedTeam ? JSON.stringify(assignedTeam) : null, estimatedDelivery || deadline || null
            ],
            function(err) {
              if (err) {
                reject(err);
              } else {
                resolve(this.lastID);
              }
            }
          );
        }
      );
    });
  },

  // Update whole project data, supporting manual status and updating milestones
  update: (id, projectData) => {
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
      approverName,
      approverDesignation,
      approvalSignature,
      approvalRating,
      approvalFeedback,
      approvalTimestamp,
      priority,
      coordinatorId,
      assignedTeam,
      estimatedDelivery,
      actualDelivery,
      revisionCount
    } = projectData;

    // Standardize values as 0 or 1
    const cg = colourGrading ? 1 : 0;
    const am = audioMix ? 1 : 0;
    const sub = subtitle ? 1 : 0;
    const fc = formatConversion ? 1 : 0;
    const so = clientSignoff ? 1 : 0;

    return new Promise((resolve, reject) => {
      // Get existing data to preserve if not passed
      db.get('SELECT * FROM projects WHERE id = ?', [id], (getErr, row) => {
        if (getErr) return reject(getErr);
        if (!row) return reject(new Error('Project not found'));
        
        const finalStatus = status || row.status;
        const updatedMilestones = computeMilestones(cg, am, sub, fc, so, row.milestones);
        
        const fInternalNotes = internalNotes !== undefined ? internalNotes : row.internalNotes;
        const fApproverName = approverName !== undefined ? approverName : row.approverName;
        const fApproverDesignation = approverDesignation !== undefined ? approverDesignation : row.approverDesignation;
        const fApprovalSignature = approvalSignature !== undefined ? approvalSignature : row.approvalSignature;
        const fApprovalRating = approvalRating !== undefined ? approvalRating : row.approvalRating;
        const fApprovalFeedback = approvalFeedback !== undefined ? approvalFeedback : row.approvalFeedback;
        const fApprovalTimestamp = approvalTimestamp !== undefined ? approvalTimestamp : row.approvalTimestamp;

        const fPriority = priority !== undefined ? priority : row.priority;
        const fCoordinatorId = coordinatorId !== undefined ? coordinatorId : row.coordinatorId;
        const fAssignedTeam = assignedTeam !== undefined ? (typeof assignedTeam === 'object' ? JSON.stringify(assignedTeam) : assignedTeam) : row.assignedTeam;
        const fEstimatedDelivery = estimatedDelivery !== undefined ? estimatedDelivery : row.estimatedDelivery;
        const fActualDelivery = actualDelivery !== undefined ? actualDelivery : row.actualDelivery;
        const fRevisionCount = revisionCount !== undefined ? revisionCount : row.revisionCount;

        db.run(
          `UPDATE projects 
           SET projectName = ?, 
               clientName = ?, 
               colourGrading = ?, 
               audioMix = ?, 
               subtitle = ?, 
               formatConversion = ?, 
               clientSignoff = ?, 
               status = ?, 
               notes = ?, 
               deadline = ?,
               milestones = ?,
               internalNotes = ?,
               approverName = ?,
               approverDesignation = ?,
               approvalSignature = ?,
               approvalRating = ?,
               approvalFeedback = ?,
               approvalTimestamp = ?,
               priority = ?,
               coordinatorId = ?,
               assignedTeam = ?,
               estimatedDelivery = ?,
               actualDelivery = ?,
               revisionCount = ?,
               updatedAt = datetime('now', 'localtime')
           WHERE id = ?`,
          [
            projectName, clientName, cg, am, sub, fc, so, finalStatus, notes || null, deadline || null, updatedMilestones,
            fInternalNotes, fApproverName, fApproverDesignation, fApprovalSignature, fApprovalRating, fApprovalFeedback, fApprovalTimestamp,
            fPriority, fCoordinatorId, fAssignedTeam, fEstimatedDelivery, fActualDelivery, fRevisionCount,
            id
          ],
          function(err) {
            if (err) {
              reject(err);
            } else {
              resolve({ 
                changes: this.changes, 
                status: finalStatus,
                checklist: { colourGrading: cg, audioMix: am, subtitle: sub, formatConversion: fc, clientSignoff: so }
              });
            }
          }
        );
      });
    });
  },

  // Patch a specific checklist field directly
  patchField: (id, field, value, currentProject) => {
    // Current checklist states from DB project object
    const checklist = {
      colourGrading: currentProject.colourGrading,
      audioMix: currentProject.audioMix,
      subtitle: currentProject.subtitle,
      formatConversion: currentProject.formatConversion,
      clientSignoff: currentProject.clientSignoff
    };

    // Apply the patch value
    checklist[field] = value ? 1 : 0;

    const updatedMilestones = computeMilestones(
      checklist.colourGrading,
      checklist.audioMix,
      checklist.subtitle,
      checklist.formatConversion,
      checklist.clientSignoff,
      currentProject.milestones
    );

    return new Promise((resolve, reject) => {
      db.run(
        `UPDATE projects 
         SET ${field} = ?, 
             milestones = ?,
             updatedAt = datetime('now', 'localtime') 
         WHERE id = ?`,
        [checklist[field], updatedMilestones, id],
        function(err) {
          if (err) {
            reject(err);
          } else {
            resolve({ 
              changes: this.changes, 
              status: currentProject.status,
              updatedValue: checklist[field]
            });
          }
        }
      );
    });
  },

  // Get status count aggregations
  getStatusCounts: (clientName = null) => {
    return new Promise((resolve, reject) => {
      let query = `
        SELECT 
          COUNT(*) as total,
          SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) as pending,
          SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) as inProgress,
          SUM(CASE WHEN status = 'Ready For Review' THEN 1 ELSE 0 END) as readyForReview,
          SUM(CASE WHEN status = 'Approved' THEN 1 ELSE 0 END) as approved,
          SUM(CASE WHEN status = 'Revision Required' THEN 1 ELSE 0 END) as revisionRequired
         FROM projects`;
      const params = [];
      if (clientName) {
        query += ' WHERE clientName = ?';
        params.push(clientName);
      }
      db.all(query, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          const result = rows[0] || { total: 0, pending: 0, inProgress: 0, readyForReview: 0, approved: 0, revisionRequired: 0 };
          resolve({
            totalProjects: result.total || 0,
            pendingProjects: result.pending || 0,
            inProgressProjects: result.inProgress || 0,
            readyForReviewProjects: result.readyForReview || 0,
            approvedProjects: result.approved || 0,
            revisionRequiredProjects: result.revisionRequired || 0
          });
        }
      });
    });
  },

  // Get monthly trends for completed & approved projects
  getMonthlyTrends: (clientName = null) => {
    return new Promise((resolve, reject) => {
      let query = `
        SELECT 
          strftime('%Y-%m', createdAt) as month,
          SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) as completed,
          SUM(CASE WHEN status = 'Approved' THEN 1 ELSE 0 END) as approved
         FROM projects`;
      const params = [];
      if (clientName) {
        query += ' WHERE clientName = ?';
        params.push(clientName);
      }
      query += `
         GROUP BY month
         ORDER BY month ASC
         LIMIT 12`;
      db.all(query, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  },

  // Get checklist completion rates
  getChecklistCompletionRates: (clientName = null) => {
    return new Promise((resolve, reject) => {
      let query = `
        SELECT 
          COUNT(*) as total,
          SUM(colourGrading) as cgCount,
          SUM(audioMix) as amCount,
          SUM(subtitle) as subCount,
          SUM(formatConversion) as fcCount
         FROM projects`;
      const params = [];
      if (clientName) {
        query += ' WHERE clientName = ?';
        params.push(clientName);
      }
      db.all(query, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          const data = rows[0] || { total: 0, cgCount: 0, amCount: 0, subCount: 0, fcCount: 0 };
          const total = data.total || 1; // avoid divide by zero
          resolve({
            colourGrading: Math.round(((data.cgCount || 0) / total) * 100),
            audioMix: Math.round(((data.amCount || 0) / total) * 100),
            subtitle: Math.round(((data.subCount || 0) / total) * 100),
            formatConversion: Math.round(((data.fcCount || 0) / total) * 100)
          });
        }
      });
    });
  },

  // Delete a project by its primary ID
  delete: (id) => {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM projects WHERE id = ?', [id], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.changes);
        }
      });
    });
  }
};

module.exports = { Project, calculateProjectStatus };
