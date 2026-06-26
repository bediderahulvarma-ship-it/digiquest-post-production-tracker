const express = require('express');
const router = express.Router();
const registrationController = require('../controllers/registrationController');
const { authMiddleware, authorize } = require('../middleware/authMiddleware');

// Public route for companies requesting signup
router.post('/register', registrationController.register);

// Protected routes (Admin/Super Admin only)
router.get('/', authMiddleware, authorize(['SUPER_ADMIN', 'ADMIN']), registrationController.getRegistrations);
router.post('/:id/approve', authMiddleware, authorize(['SUPER_ADMIN', 'ADMIN']), registrationController.approveRegistration);
router.post('/:id/reject', authMiddleware, authorize(['SUPER_ADMIN', 'ADMIN']), registrationController.rejectRegistration);

module.exports = router;
