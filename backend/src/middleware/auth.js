const jwt = require('jsonwebtoken');
const logger = require('../config/logger');

const users = new Map([
  ['admin', { 
    id: '1', 
    username: 'admin', 
    password: '$2a$10$7sgHQ3S0TG4wh/fglvgijOTr.mmOcBqqEc5ks7N3yFCcS4zQ1.QU2', // password: admin123
    role: 'admin' 
  }],
  ['operator', { 
    id: '2', 
    username: 'operator', 
    password: '$2a$10$uk5szEJZXzAi9e5vd9XdreprjzHpQmwwi8KcCZisVcHvc75bkqs1W', // password: operator123
    role: 'operator' 
  }]
]);

const authenticate = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ 
        error: 'Authentication required',
        message: 'No token provided' 
      });
    }

    const token = authHeader.substring(7);
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'default_secret');
    
    req.user = decoded;
    next();
  } catch (error) {
    logger.error('Authentication failed', { error: error.message });
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ 
        error: 'Token expired',
        message: 'Please login again' 
      });
    }
    
    return res.status(401).json({ 
      error: 'Invalid token',
      message: 'Authentication failed' 
    });
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ 
        error: 'Authentication required' 
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        error: 'Forbidden',
        message: 'Insufficient permissions' 
      });
    }

    next();
  };
};

module.exports = { authenticate, authorize, users };
