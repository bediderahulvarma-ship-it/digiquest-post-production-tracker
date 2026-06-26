const db = require('../database/db');

const User = {
  findByUsername: (username) => {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM users WHERE username = ?', [username], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  },

  findById: (id) => {
    return new Promise((resolve, reject) => {
      db.get('SELECT id, username, role, clientName, createdAt FROM users WHERE id = ?', [id], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  },

  create: (userData) => {
    const { username, password, role, clientName } = userData;
    return new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO users (username, password, role, clientName) VALUES (?, ?, ?, ?)',
        [username, password, role, clientName || null],
        function(err) {
          if (err) {
            reject(err);
          } else {
            resolve({ id: this.lastID, username, role, clientName });
          }
        }
      );
    });
  }
};

module.exports = User;
