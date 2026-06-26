const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/userModel');
const Customer = require('../models/customerModel');
const { JWT_SECRET } = require('../middleware/authMiddleware');

const userController = {
  // Login standard username/password
  login: async (req, res, next) => {
    try {
      const { username, password } = req.body;

      if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required.' });
      }

      const user = await User.findByUsername(username.trim());
      if (!user) {
        return res.status(401).json({ error: 'Invalid username or password.' });
      }

      const isMatch = bcrypt.compareSync(password, user.password);
      if (!isMatch) {
        return res.status(401).json({ error: 'Invalid username or password.' });
      }

      // Generate JWT Token
      const token = jwt.sign(
        { id: user.id, username: user.username, role: user.role, clientName: user.clientName },
        JWT_SECRET,
        { expiresIn: '24h' }
      );

      res.status(200).json({
        message: 'Login successful',
        token,
        user: {
          id: user.id,
          username: user.username,
          role: user.role,
          clientName: user.clientName
        }
      });
    } catch (err) {
      next(err);
    }
  },

  // Admin creates Client Credentials
  createClientUser: async (req, res, next) => {
    try {
      const { username, password, clientName } = req.body;

      if (!username || !password || !clientName) {
        return res.status(400).json({ error: 'Username, password, and client name are required.' });
      }

      // Check if client name is registered in customers directory, otherwise create customer record
      let customer = await Customer.findByName(clientName.trim());
      if (!customer) {
        customer = await Customer.create({ clientName: clientName.trim(), email: '', phone: '' });
      }

      // Check if user already exists
      const existingUser = await User.findByUsername(username.trim());
      if (existingUser) {
        return res.status(400).json({ error: 'Username already exists. Please choose another one.' });
      }

      // Hash password and save user
      const hashedPassword = bcrypt.hashSync(password.trim(), 10);
      const newUser = await User.create({
        username: username.trim(),
        password: hashedPassword,
        role: 'CLIENT',
        clientName: clientName.trim()
      });

      res.status(201).json({
        message: 'Client account created successfully.',
        user: {
          id: newUser.id,
          username: newUser.username,
          role: newUser.role,
          clientName: newUser.clientName
        }
      });
    } catch (err) {
      next(err);
    }
  },

  // Get current user profile from req.user (resolved by authMiddleware)
  getMe: async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(404).json({ error: 'User session not found.' });
      }
      res.status(200).json(req.user);
    } catch (err) {
      next(err);
    }
  },

  // Get all users (Admin/Super Admin only)
  getUsers: async (req, res, next) => {
    try {
      const { role, clientName } = req.query;
      const filters = {};
      if (role) filters.role = role;
      if (clientName) filters.clientName = clientName;

      const list = await User.findAll(filters);
      res.status(200).json(list);
    } catch (err) {
      next(err);
    }
  },

  // Create a new user (with dynamic validation)
  createUser: async (req, res, next) => {
    try {
      const { username, password, role, clientName, designation, teamRole } = req.body;

      if (!username || !password || !role) {
        return res.status(400).json({ error: 'Username, password, and role are required.' });
      }

      // Enforce role creation permissions
      if (req.user.role === 'ADMIN') {
        if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
          return res.status(403).json({ error: 'Access denied: Coordinators cannot create Administrator accounts.' });
        }
      }

      // Check if user already exists
      const existingUser = await User.findByUsername(username.trim());
      if (existingUser) {
        return res.status(400).json({ error: 'Username already exists.' });
      }

      const hashedPassword = bcrypt.hashSync(password.trim(), 10);
      const newUser = await User.create({
        username: username.trim(),
        password: hashedPassword,
        role: role.trim(),
        clientName: clientName ? clientName.trim() : null,
        designation: designation ? designation.trim() : null,
        teamRole: teamRole ? teamRole.trim() : null
      });

      res.status(201).json({
        message: 'User created successfully.',
        user: newUser
      });
    } catch (err) {
      next(err);
    }
  },

  // Delete user (with authorization check)
  deleteUser: async (req, res, next) => {
    try {
      const { id } = req.params;
      
      const targetUser = await User.findById(id);
      if (!targetUser) {
        return res.status(404).json({ error: 'User not found.' });
      }

      // Cannot delete self
      if (req.user.id === parseInt(id, 10)) {
        return res.status(400).json({ error: 'Access denied: You cannot delete your own account.' });
      }

      // Enforce permissions
      if (req.user.role === 'ADMIN') {
        if (targetUser.role === 'SUPER_ADMIN' || targetUser.role === 'ADMIN') {
          return res.status(403).json({ error: 'Access denied: Coordinators cannot delete Administrator accounts.' });
        }
      }

      await User.delete(id);
      res.status(200).json({ message: 'User deleted successfully.' });
    } catch (err) {
      next(err);
    }
  }
};

module.exports = userController;
