'use strict';

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User } = require('../models');
const LoginSession = require('../models/LoginSession');   

const AuditLogger = require('../services/auditLogger');

// Helper to sign JWT token
const signToken = (id) => {
  return jwt.sign(
    { id },
    process.env.JWT_SECRET || 'learnsphere_dev_jwt_secret_2026',
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    }
  );
};

/**
 * Register a new user
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email and password are required' });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      return res.status(400).json({ error: 'Email already in use' });
    }

    // Hash password
    const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS, 10) || 10;
    const password_hash = await bcrypt.hash(password, saltRounds);

    // Create user
    const newUser = await User.create({
      name,
      email,
      password_hash,
      role: role || 'student', // default to student
    });

    // Write audit log
    await AuditLogger.log(newUser.id, 'auth_register', null, { email: newUser.email, name: newUser.name });

    // Sign JWT
    const token = signToken(newUser.id);

    // Remove password hash from output
    const userJson = newUser.toJSON();
    delete userJson.password_hash;

    res.status(201).json({
      status: 'success',
      token,
      user: userJson,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Log in an existing user
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Please provide email and password' });
    }

    // Check if user exists
    const user = await User.findOne({ where: { email } });
    if (!user) {
      await AuditLogger.log(null, 'auth_login_failed', null, { email, reason: 'email_not_found' });
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Verify password hash
    const isCorrect = await bcrypt.compare(password, user.password_hash);
    if (!isCorrect) {
      await AuditLogger.log(user.id, 'auth_login_failed', null, { email, reason: 'incorrect_password' });
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Write audit log
    await AuditLogger.log(user.id, 'auth_login', null, { email: user.email });

    // Create a login session record                                   
    await LoginSession.create({
      user_id: user.id,
      ip_address: req.ip,
      user_agent: req.headers['user-agent'],
    });

    // Sign JWT
    const token = signToken(user.id);

    // Remove password hash from response
    const userJson = user.toJSON();
    delete userJson.password_hash;

    res.status(200).json({
      status: 'success',
      token,
      user: userJson,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get current logged in user details
 */
const getMe = async (req, res, next) => {
  try {
    // req.user was populated by protect middleware
    const userJson = req.user.toJSON();
    delete userJson.password_hash;

    res.status(200).json({
      status: 'success',
      user: userJson,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Log out current user — closes their active session(s)
 */
const logout = async (req, res, next) => {
  try {
    await LoginSession.update(
      { logout_at: new Date(), status: 'logged_out' },
      { where: { user_id: req.user.id, status: 'active' } }
    );
    res.status(200).json({ status: 'success', message: 'Logged out' });
  } catch (err) {
    next(err);
  }
};

/**
 * Get current user's login history
 */
const getLoginHistory = async (req, res, next) => {
  try {
    const sessions = await LoginSession.findAll({
      where: { user_id: req.user.id },
      order: [['login_at', 'DESC']],
      limit: 50,
    });
    res.status(200).json({ status: 'success', sessions });
  } catch (err) {
    next(err);
  }
};

/**
 * Update current logged-in user profile
 */
const updateProfile = async (req, res, next) => {
  try {
    const { name, profile_image } = req.body;

    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (name) {
      if (name.trim().length < 2) {
        return res.status(400).json({ error: 'Name must be at least 2 characters long' });
      }
      user.name = name;
    }

    if (profile_image !== undefined) {
      user.profile_image = profile_image;
    }

    await user.save();

    const userJson = user.toJSON();
    delete userJson.password_hash;

    res.status(200).json({
      status: 'success',
      user: userJson
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Change password for the currently logged-in user (requires current password)
 */
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long' });
    }

    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const isCorrect = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isCorrect) {
      await AuditLogger.log(user.id, 'auth_password_change_failed', null, { reason: 'incorrect_current_password' });
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS, 10) || 10;
    user.password_hash = await bcrypt.hash(newPassword, saltRounds);
    await user.save();

    await AuditLogger.log(user.id, 'auth_password_changed', null, {});

    res.status(200).json({ status: 'success', message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  register,
  login,
  getMe,
  updateProfile,
  logout,
  getLoginHistory,
  changePassword,
};
