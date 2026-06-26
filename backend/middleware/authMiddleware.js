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
    if (!req.user) {
      return res.status(403).json({ error: 'Forbidden. You do not have permissions for this action.' });
    }

    const userRole = req.user.role;
    let allowedRoles = [...roles];

    // Role inheritance hierarchy
    if (allowedRoles.includes('ADMIN') || allowedRoles.includes('TEAM_MEMBER')) {
      if (!allowedRoles.includes('SUPER_ADMIN')) {
        allowedRoles.push('SUPER_ADMIN');
      }
    }
    if (allowedRoles.includes('TEAM_MEMBER')) {
      if (!allowedRoles.includes('ADMIN')) {
        allowedRoles.push('ADMIN');
      }
    }
    if (allowedRoles.includes('CLIENT_REVIEWER')) {
      if (!allowedRoles.includes('CLIENT_COORDINATOR')) {
        allowedRoles.push('CLIENT_COORDINATOR');
      }
    }

    // Direct mapping client legacy compatibility
    if (allowedRoles.includes('CLIENT') && (userRole === 'CLIENT_COORDINATOR' || userRole === 'CLIENT_REVIEWER')) {
      allowedRoles.push('CLIENT_COORDINATOR', 'CLIENT_REVIEWER');
    }

    if (allowedRoles.length && !allowedRoles.includes(userRole)) {
      return res.status(403).json({ error: 'Forbidden. You do not have permissions for this action.' });
    }
    next();
  };
};

module.exports = { authMiddleware, authorize, JWT_SECRET };
