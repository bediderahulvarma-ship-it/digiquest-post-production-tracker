const bcrypt = require('bcryptjs');
const Registration = require('../models/registrationModel');
const Customer = require('../models/customerModel');
const User = require('../models/userModel');
const Notification = require('../models/notificationModel');

const registrationController = {
  // Public signup request
  register: async (req, res, next) => {
    try {
      const { clientName, email, phone, username, password } = req.body;

      if (!clientName || !username || !password) {
        return res.status(400).json({ error: 'Company Name, Coordinator Username, and Password are required.' });
      }

      // Check if clientName already exists in customers directory
      const existingCustomer = await Customer.findByName(clientName.trim());
      if (existingCustomer) {
        return res.status(400).json({ error: `Company '${clientName}' is already registered.` });
      }

      // Check if username is taken in active users
      const existingUser = await User.findByUsername(username.trim());
      if (existingUser) {
        return res.status(400).json({ error: `Username '${username}' is already taken.` });
      }

      // Check if duplicate request is pending
      const pendingReg = await Registration.findByClientName(clientName.trim());
      if (pendingReg && pendingReg.status === 'Pending') {
        return res.status(400).json({ error: 'A registration request for this company is already pending review.' });
      }

      const pendingUser = await Registration.findByUsername(username.trim());
      if (pendingUser && pendingUser.status === 'Pending') {
        return res.status(400).json({ error: 'Username is already pending review for another registration request.' });
      }

      const hashedPassword = bcrypt.hashSync(password.trim(), 10);
      const regId = await Registration.create({
        clientName: clientName.trim(),
        email: email ? email.trim() : '',
        phone: phone ? phone.trim() : '',
        coordinatorUsername: username.trim(),
        coordinatorPassword: hashedPassword
      });

      // Notify Admin
      await Notification.create({
        projectId: null,
        message: `New Company Registration: '${clientName}' is requesting coordinator credentials for '${username}'.`,
        type: 'warning',
        recipient: 'admin'
      });

      res.status(201).json({
        message: 'Registration request submitted successfully. Awaiting administrator approval.',
        registrationId: regId
      });
    } catch (err) {
      next(err);
    }
  },

  // Get all registrations (Admin/Super Admin only)
  getRegistrations: async (req, res, next) => {
    try {
      const list = await Registration.findAll();
      res.status(200).json(list);
    } catch (err) {
      next(err);
    }
  },

  // Approve and activate company registration
  approveRegistration: async (req, res, next) => {
    try {
      const { id } = req.params;

      const request = await Registration.findById(id);
      if (!request) {
        return res.status(404).json({ error: 'Registration request not found.' });
      }

      if (request.status !== 'Pending') {
        return res.status(400).json({ error: `Registration request cannot be approved. Current status: ${request.status}` });
      }

      // 1. Create client customer directory entry
      let customer = await Customer.findByName(request.clientName);
      if (!customer) {
        customer = await Customer.create({
          clientName: request.clientName,
          email: request.email,
          phone: request.phone
        });
      }

      // 2. Create client coordinator user account
      const newUser = await User.create({
        username: request.coordinatorUsername,
        password: request.coordinatorPassword, // already hashed
        role: 'CLIENT_COORDINATOR',
        clientName: request.clientName
      });

      // 3. Mark request as Approved
      await Registration.updateStatus(id, 'Approved');

      // Create notifications
      await Notification.create({
        projectId: null,
        message: `Registration Activated: Company '${request.clientName}' has been activated. Coordinator user '${request.coordinatorUsername}' created by ${req.user.username}.`,
        type: 'success',
        recipient: 'admin'
      });

      res.status(200).json({
        message: 'Company registration approved and activated successfully.',
        coordinator: {
          id: newUser.id,
          username: newUser.username,
          clientName: newUser.clientName
        }
      });
    } catch (err) {
      next(err);
    }
  },

  // Reject registration
  rejectRegistration: async (req, res, next) => {
    try {
      const { id } = req.params;

      const request = await Registration.findById(id);
      if (!request) {
        return res.status(404).json({ error: 'Registration request not found.' });
      }

      if (request.status !== 'Pending') {
        return res.status(400).json({ error: `Registration request cannot be rejected. Current status: ${request.status}` });
      }

      await Registration.updateStatus(id, 'Rejected');

      res.status(200).json({ message: 'Company registration request has been rejected.' });
    } catch (err) {
      next(err);
    }
  }
};

module.exports = registrationController;
