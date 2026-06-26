const jwt = require('jsonwebtoken');
const User = require('../models/userModel');

const JWT_SECRET = process.env.JWT_SECRET || 'digiquest_secure_jwt_secret_token_2026';

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Access denied. No token provided.' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);

    // Fetch fresh user info
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ error: 'User session invalid or deleted.' });
    }

    req.user = user;
    next();
  } catch (err) {
    console.error('JWT Authentication Error:', err.message);
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
};

const authorize = (roles = []) => {
  if (typeof roles === 'string') {
    roles = [roles];
  }

  return (req, res, next) => {
    if (!req.user || (roles.length && !roles.includes(req.user.role))) {
      return res.status(403).json({ error: 'Forbidden. You do not have permissions for this action.' });
    }
    next();
  };
};

module.exports = { authMiddleware, authorize, JWT_SECRET };
