const db = require('../database/db');

const Workflow = {
  // Get all active workflow stages sorted by orderIndex
  getStages: () => {
    return new Promise((resolve, reject) => {
      db.all('SELECT * FROM workflow_stages ORDER BY orderIndex ASC', [], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  },

  // Create a new stage
  createStage: (name, orderIndex) => {
    return new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO workflow_stages (name, orderIndex) VALUES (?, ?)',
        [name, orderIndex],
        function(err) {
          if (err) {
            reject(err);
          } else {
            resolve(this.lastID);
          }
        }
      );
    });
  },

  // Rename or reorder stage
  updateStage: (id, name, orderIndex) => {
    return new Promise((resolve, reject) => {
      db.run(
        'UPDATE workflow_stages SET name = ?, orderIndex = ? WHERE id = ?',
        [name, orderIndex, id],
        function(err) {
          if (err) {
            reject(err);
          } else {
            resolve(this.changes);
          }
        }
      );
    });
  },

  // Delete a stage
  deleteStage: (id) => {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM workflow_stages WHERE id = ?', [id], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.changes);
        }
      });
    });
  },

  // Get project stages progress list
  getProjectStages: (projectId) => {
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT ps.*, ws.name, ws.orderIndex 
         FROM project_stages ps
         JOIN workflow_stages ws ON ps.stageId = ws.id
         WHERE ps.projectId = ?
         ORDER BY ws.orderIndex ASC`,
        [projectId],
        (err, rows) => {
          if (err) {
            reject(err);
          } else {
            resolve(rows);
          }
        }
      );
    });
  },

  // Initialize stages for a new project
  initProjectStages: (projectId) => {
    return new Promise((resolve, reject) => {
      db.all('SELECT id FROM workflow_stages ORDER BY orderIndex ASC', [], (err, stages) => {
        if (err) return reject(err);
        if (stages.length === 0) return resolve();

        const stmt = db.prepare('INSERT OR IGNORE INTO project_stages (projectId, stageId, status) VALUES (?, ?, ?)');
        stages.forEach(stage => {
          stmt.run(projectId, stage.id, 'Pending');
        });
        stmt.finalize((finalErr) => {
          if (finalErr) reject(finalErr);
          else resolve();
        });
      });
    });
  },

  // Update a single project stage progress
  updateProjectStageProgress: (projectId, stageId, status, completedBy = null) => {
    const completedAt = status === 'Completed' ? new Date().toISOString().split('T')[0] : null;
    return new Promise((resolve, reject) => {
      db.run(
        `UPDATE project_stages 
         SET status = ?, completedAt = ?, completedBy = ?
         WHERE projectId = ? AND stageId = ?`,
        [status, completedAt, completedBy, projectId, stageId],
        function(err) {
          if (err) {
            reject(err);
          } else {
            resolve(this.changes);
          }
        }
      );
    });
  },

  // Sync project stages to project legacy checklist columns (colourGrading, audioMix, etc.)
  syncProjectLegacyChecklist: (projectId) => {
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT ps.*, ws.name 
         FROM project_stages ps
         JOIN workflow_stages ws ON ps.stageId = ws.id
         WHERE ps.projectId = ?`,
        [projectId],
        (err, projectStages) => {
          if (err) return reject(err);

          const updates = {
            colourGrading: 0,
            audioMix: 0,
            subtitle: 0,
            formatConversion: 0,
            clientSignoff: 0
          };

          projectStages.forEach(ps => {
            const name = ps.name.toLowerCase();
            const isCompleted = ps.status === 'Completed' ? 1 : 0;
            if (name.includes('colour') || name.includes('color')) {
              updates.colourGrading = isCompleted;
            }
            if (name.includes('audio')) {
              updates.audioMix = isCompleted;
            }
            if (name.includes('subtitle')) {
              updates.subtitle = isCompleted;
            }
            if (name.includes('format') || name.includes('conversion') || name.includes('master')) {
              updates.formatConversion = isCompleted;
            }
            if (name.includes('sign-off') || name.includes('signoff') || name.includes('approve')) {
              updates.clientSignoff = isCompleted;
            }
          });

          const allCoreDone = (updates.colourGrading === 1 && updates.audioMix === 1 && updates.subtitle === 1 && updates.formatConversion === 1);
          let finalStatus = 'Pending';
          if (allCoreDone) {
            finalStatus = updates.clientSignoff === 1 ? 'Approved' : 'Ready For Review';
          }

          db.get('SELECT status FROM projects WHERE id = ?', [projectId], (selErr, row) => {
            if (selErr) return reject(selErr);
            let statusToSet = finalStatus;
            
            // Keep active status if it's already running and we haven't reached 'Completed'
            if (finalStatus === 'Pending' && row && (row.status === 'In Progress' || row.status === 'Revision Required' || row.status === 'Ready For Review')) {
              statusToSet = row.status;
            }

            db.run(
              `UPDATE projects 
               SET colourGrading = ?, audioMix = ?, subtitle = ?, formatConversion = ?, clientSignoff = ?, status = ?, updatedAt = datetime('now', 'localtime')
               WHERE id = ?`,
              [updates.colourGrading, updates.audioMix, updates.subtitle, updates.formatConversion, updates.clientSignoff, statusToSet, projectId],
              function(upErr) {
                if (upErr) reject(upErr);
                else resolve({ status: statusToSet, checklist: updates });
              }
            );
          });
        }
      );
    });
  }
};

module.exports = Workflow;
