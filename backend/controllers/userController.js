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
  }
};

module.exports = userController;
