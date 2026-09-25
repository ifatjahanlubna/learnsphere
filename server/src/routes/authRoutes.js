'use strict';

const express = require('express');
const { register, login, getMe, updateProfile, logout, getLoginHistory, changePassword } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

const rateLimiter = require('../middleware/rateLimitMiddleware');
const { validate, validators } = require('../middleware/validationMiddleware');

const router = express.Router();

// Strict limit on authentication endpoints to prevent brute-force
const authRateLimit = rateLimiter({
  windowMs: 60000, // 1 minute
  max: 5,
  message: 'Too many auth attempts from this IP. Please try again after 60 seconds.'
});

const registerSchema = validate({
  name: [validators.required(), validators.minLength(2)],
  email: [validators.required(), validators.isEmail()],
  password: [validators.required(), validators.minLength(6)],
  role: [validators.isEnum(['student', 'admin'])]
});

const loginSchema = validate({
  email: [validators.required(), validators.isEmail()],
  password: [validators.required()]
});

router.post('/register', authRateLimit, registerSchema, register);
router.post('/login', authRateLimit, loginSchema, login);
router.get('/me', protect, getMe);
router.patch('/profile', protect, updateProfile);
router.post('/change-password', protect, authRateLimit, changePassword);
router.post('/logout', protect, logout);                    
router.get('/login-history', protect, getLoginHistory);      

module.exports = router;
