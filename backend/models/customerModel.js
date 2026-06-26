const db = require('../database/db');

// Customer DB queries wrapped in Promises
const Customer = {
  // Get all customers sorted alphabetically by client name
  findAll: () => {
    return new Promise((resolve, reject) => {
      db.all('SELECT * FROM customers ORDER BY clientName ASC', [], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  },
  
  // Find a customer by name
  findByName: (clientName) => {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM customers WHERE clientName = ?', [clientName], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  },

  // Create a new customer
  create: (customerData) => {
    const { clientName, email, phone } = customerData;
    return new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO customers (clientName, email, phone) VALUES (?, ?, ?)',
        [clientName, email || null, phone || null],
        function(err) {
          if (err) {
            reject(err);
          } else {
            resolve({ id: this.lastID, clientName, email, phone });
          }
        }
      );
    });
  },

  update: (id, customerData) => {
    const { clientName, email, phone } = customerData;
    return new Promise((resolve, reject) => {
      db.run(
        'UPDATE customers SET clientName = ?, email = ?, phone = ? WHERE id = ?',
        [clientName, email || null, phone || null, id],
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
      db.run('DELETE FROM customers WHERE id = ?', [id], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.changes);
        }
      });
    });
  }
};

module.exports = Customer;
