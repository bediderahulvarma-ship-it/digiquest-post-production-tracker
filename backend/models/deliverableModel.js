const db = require('../database/db');

const Deliverable = {
  findByProjectId: (projectId) => {
    return new Promise((resolve, reject) => {
      db.all(
        'SELECT * FROM deliverables WHERE projectId = ? ORDER BY fileName ASC, versionNumber DESC',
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

  findById: (id) => {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM deliverables WHERE id = ?', [id], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  },

  getLatestVersion: (projectId, fileName) => {
    return new Promise((resolve, reject) => {
      db.get(
        'SELECT MAX(versionNumber) as maxVer FROM deliverables WHERE projectId = ? AND fileName = ?',
        [projectId, fileName],
        (err, row) => {
          if (err) {
            reject(err);
          } else {
            resolve(row ? (row.maxVer || 0) : 0);
          }
        }
      );
    });
  },

  create: (data) => {
    const { projectId, fileName, filePath, versionNumber, uploadedBy, type, status } = data;
    return new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO deliverables (projectId, fileName, filePath, versionNumber, uploadedBy, type, status)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [projectId, fileName, filePath, versionNumber, uploadedBy, type || 'Preview', status || 'Active'],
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

  updateStatus: (id, status) => {
    return new Promise((resolve, reject) => {
      db.run('UPDATE deliverables SET status = ? WHERE id = ?', [status, id], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.changes);
        }
      });
    });
  },

  markPreviousVersionsReplaced: (projectId, fileName, currentId) => {
    return new Promise((resolve, reject) => {
      db.run(
        "UPDATE deliverables SET status = 'Replaced' WHERE projectId = ? AND fileName = ? AND id != ? AND status = 'Active'",
        [projectId, fileName, currentId],
        function(err) {
          if (err) {
            reject(err);
          } else {
            resolve(this.changes);
          }
        }
      );
    });
  }
};

module.exports = Deliverable;
