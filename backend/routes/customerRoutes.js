const express = require('express');
const router = express.Router();
const customerController = require('../controllers/customerController');
const { authMiddleware, authorize } = require('../middleware/authMiddleware');
const { validateCustomer } = require('../middleware/validationMiddleware');

// Route definitions for customers - protected
router.get('/', authMiddleware, customerController.getCustomers);
router.post('/', authMiddleware, authorize(['SUPER_ADMIN', 'ADMIN']), validateCustomer, customerController.createCustomer);
router.put('/:id', authMiddleware, authorize(['SUPER_ADMIN', 'ADMIN']), validateCustomer, customerController.updateCustomer);
router.delete('/:id', authMiddleware, authorize(['SUPER_ADMIN', 'ADMIN']), customerController.deleteCustomer);

module.exports = router;
