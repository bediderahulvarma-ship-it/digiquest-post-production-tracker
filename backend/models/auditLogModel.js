const db = require('../database/db');

// Audit Log DB queries wrapped in Promises
const AuditLog = {
  // Create an audit log entry for a specific project
  create: (projectId, action) => {
    return new Promise((resolve, reject) => {
      // Insert with current time
      db.run(
        `INSERT INTO auditLogs (projectId, action, timestamp) 
         VALUES (?, ?, datetime('now', 'localtime'))`,
        [projectId, action],
        function(err) {
          if (err) {
            reject(err);
          } else {
            resolve({ id: this.lastID, projectId, action });
          }
        }
      );
    });
  },

  // Get all audit logs for a project, sorted by most recent first
  findByProjectId: (projectId) => {
    return new Promise((resolve, reject) => {
      db.all(
        'SELECT * FROM auditLogs WHERE projectId = ? ORDER BY id DESC',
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
  }
};

module.exports = AuditLog;
