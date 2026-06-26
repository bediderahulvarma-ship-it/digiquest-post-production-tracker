const Customer = require('../models/customerModel');

// Controller for Customer endpoints
const customerController = {
  // Get all customers
  getCustomers: async (req, res, next) => {
    try {
      const customers = await Customer.findAll();
      res.status(200).json(customers);
    } catch (err) {
      next(err);
    }
  },

  // Create a new customer
  createCustomer: async (req, res, next) => {
    try {
      const { clientName, email, phone } = req.body;

      // Check if customer with this name already exists
      const existing = await Customer.findByName(clientName);
      if (existing) {
        return res.status(400).json({ error: `Customer '${clientName}' already exists.` });
      }

      const newCustomer = await Customer.create({ clientName, email, phone });
      res.status(201).json({
        message: 'Customer created successfully',
        customer: newCustomer
      });
    } catch (err) {
      next(err);
    }
  }
};

module.exports = customerController;
