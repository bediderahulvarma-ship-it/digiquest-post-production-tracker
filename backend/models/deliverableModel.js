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
    const { projectId, fileName, filePath, versionNumber, uploadedBy } = data;
    return new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO deliverables (projectId, fileName, filePath, versionNumber, uploadedBy)
         VALUES (?, ?, ?, ?, ?)`,
        [projectId, fileName, filePath, versionNumber, uploadedBy],
        function(err) {
          if (err) {
            reject(err);
          } else {
            resolve(this.lastID);
          }
        }
      );
    });
  }
};

module.exports = Deliverable;
