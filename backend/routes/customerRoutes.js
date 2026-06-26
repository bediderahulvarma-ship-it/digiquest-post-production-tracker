const express = require('express');
const router = express.Router();
const customerController = require('../controllers/customerController');
const { validateCustomer } = require('../middleware/validationMiddleware');

// Route definitions for customers
router.get('/', customerController.getCustomers);
router.post('/', validateCustomer, customerController.createCustomer);

module.exports = router;
