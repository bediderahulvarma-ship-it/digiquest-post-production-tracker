const db = require('../database/db');

const Comment = {
  // Find all comments for a project
  findAllByProjectId: (projectId) => {
    return new Promise((resolve, reject) => {
      db.all(
        'SELECT * FROM comments WHERE projectId = ? ORDER BY id ASC',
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

  // Find a comment by ID
  findById: (id) => {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM comments WHERE id = ?', [id], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  },

  // Create a new comment
  create: (commentData) => {
    const { projectId, author, role, content, parentId, category, isRevisionRequest } = commentData;
    return new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO comments (projectId, author, role, content, parentId, category, isRevisionRequest, timestamp)
         VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', 'localtime'))`,
        [projectId, author, role, content, parentId || null, category || null, isRevisionRequest || 0],
        function(err) {
          if (err) {
            reject(err);
          } else {
            resolve({
              id: this.lastID,
              projectId,
              author,
              role,
              content,
              parentId: parentId || null,
              category: category || null,
              isRevisionRequest: isRevisionRequest || 0,
              timestamp: new Date().toISOString()
            });
          }
        }
      );
    });
  }
};

module.exports = Comment;
