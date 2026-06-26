const db = require('../database/db');

const Notification = {
  // Find all notifications, optionally filtered by recipient
  findAll: (filters = {}) => {
    return new Promise((resolve, reject) => {
      let query = 'SELECT n.*, p.projectName FROM notifications n LEFT JOIN projects p ON n.projectId = p.id WHERE 1=1';
      const params = [];

      if (filters.recipient) {
        query += ' AND (n.recipient = ? OR n.recipient = "all")';
        params.push(filters.recipient);
      }

      query += ' ORDER BY n.id DESC';

      db.all(query, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  },

  // Find a notification by ID
  findById: (id) => {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM notifications WHERE id = ?', [id], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  },

  // Create a new notification
  create: (notificationData) => {
    const { projectId, message, type, recipient } = notificationData;
    return new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO notifications (projectId, message, type, recipient, read, timestamp)
         VALUES (?, ?, ?, ?, 0, datetime('now', 'localtime'))`,
        [projectId || null, message, type || 'info', recipient || 'all'],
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

  // Mark a notification as read
  markAsRead: (id) => {
    return new Promise((resolve, reject) => {
      db.run(
        'UPDATE notifications SET read = 1 WHERE id = ?',
        [id],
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

  // Mark all notifications as read for a recipient
  markAllAsRead: (recipient) => {
    return new Promise((resolve, reject) => {
      db.run(
        'UPDATE notifications SET read = 1 WHERE recipient = ? OR recipient = "all"',
        [recipient],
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

  // Delete a notification
  delete: (id) => {
    return new Promise((resolve, reject) => {
      db.run(
        'DELETE FROM notifications WHERE id = ?',
        [id],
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

module.exports = Notification;
