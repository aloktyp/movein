const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const UserModel = require('../models/UserModel');
const logger = require('../config/logger');

const router = express.Router();

router.post('/login',
  [
    body('username').notEmpty().withMessage('Username is required'),
    body('password').notEmpty().withMessage('Password is required')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { username, password } = req.body;
      
      const user = await UserModel.findOne({ username });
      
      if (!user) {
        return res.status(401).json({ 
          error: 'Invalid credentials',
          message: 'Username or password is incorrect' 
        });
      }

      const isValidPassword = await user.comparePassword(password);
      
      if (!isValidPassword) {
        return res.status(401).json({ 
          error: 'Invalid credentials',
          message: 'Username or password is incorrect' 
        });
      }

      const token = jwt.sign(
        { 
          id: user._id.toString(), 
          username: user.username, 
          role: user.role 
        },
        process.env.JWT_SECRET || 'default_secret',
        { expiresIn: '24h' }
      );

      logger.info('User logged in', { username: user.username });

      res.json({
        token,
        user: {
          id: user._id.toString(),
          username: user.username,
          role: user.role
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

router.post('/register',
  [
    body('username').isLength({ min: 3 }).withMessage('Username must be at least 3 characters'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { username, password } = req.body;

      const existingUser = await UserModel.findOne({ username });
      if (existingUser) {
        return res.status(400).json({ 
          error: 'User already exists',
          message: 'Username is already taken' 
        });
      }

      const newUser = new UserModel({
        username,
        password,
        role: 'operator'
      });

      await newUser.save();

      logger.info('New user registered', { username });

      res.status(201).json({
        message: 'User registered successfully',
        user: {
          id: newUser._id.toString(),
          username: newUser.username,
          role: newUser.role
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;
