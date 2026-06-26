const db = require('../database/db');

const Review = {
  findByProjectId: (projectId) => {
    return new Promise((resolve, reject) => {
      db.all(
        'SELECT * FROM reviews WHERE projectId = ? ORDER BY id DESC',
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

  create: (data) => {
    const { projectId, reviewerName, action, comments } = data;
    return new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO reviews (projectId, reviewerName, action, comments)
         VALUES (?, ?, ?, ?)`,
        [projectId, reviewerName, action, comments || null],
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

module.exports = Review;
