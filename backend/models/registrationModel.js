const db = require('../database/db');

const Registration = {
  create: (data) => {
    const { clientName, email, phone, coordinatorUsername, coordinatorPassword } = data;
    return new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO company_registrations (clientName, email, phone, coordinatorUsername, coordinatorPassword)
         VALUES (?, ?, ?, ?, ?)`,
        [clientName, email || null, phone || null, coordinatorUsername, coordinatorPassword],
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

  findAll: () => {
    return new Promise((resolve, reject) => {
      db.all(
        'SELECT id, clientName, email, phone, coordinatorUsername, status, createdAt FROM company_registrations ORDER BY id DESC',
        [],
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
      db.get('SELECT * FROM company_registrations WHERE id = ?', [id], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  },

  findByClientName: (clientName) => {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM company_registrations WHERE clientName = ?', [clientName], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  },

  findByUsername: (username) => {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM company_registrations WHERE coordinatorUsername = ?', [username], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  },

  updateStatus: (id, status) => {
    return new Promise((resolve, reject) => {
      db.run(
        'UPDATE company_registrations SET status = ? WHERE id = ?',
        [status, id],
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
      db.run('DELETE FROM company_registrations WHERE id = ?', [id], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.changes);
        }
      });
    });
  }
};

module.exports = Registration;
