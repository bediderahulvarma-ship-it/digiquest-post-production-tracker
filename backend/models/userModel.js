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
    const { username, password, role, clientName, designation, teamRole } = userData;
    return new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO users (username, password, role, clientName, designation, teamRole) VALUES (?, ?, ?, ?, ?, ?)',
        [username, password, role, clientName || null, designation || null, teamRole || null],
        function(err) {
          if (err) {
            reject(err);
          } else {
            resolve({ id: this.lastID, username, role, clientName, designation, teamRole });
          }
        }
      );
    });
  },

  findAll: (filters = {}) => {
    return new Promise((resolve, reject) => {
      let query = 'SELECT id, username, role, clientName, designation, teamRole, createdAt FROM users WHERE 1=1';
      const params = [];
      if (filters.role) {
        query += ' AND role = ?';
        params.push(filters.role);
      }
      if (filters.clientName) {
        query += ' AND clientName = ?';
        params.push(filters.clientName);
      }
      query += ' ORDER BY username ASC';
      db.all(query, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  },

  update: (id, userData) => {
    const { designation, teamRole, clientName, role } = userData;
    return new Promise((resolve, reject) => {
      db.run(
        'UPDATE users SET designation = ?, teamRole = ?, clientName = ?, role = ? WHERE id = ?',
        [designation || null, teamRole || null, clientName || null, role, id],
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

  delete: (id) => {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM users WHERE id = ?', [id], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.changes);
        }
      });
    });
  }
};

module.exports = User;
