'use strict';

const express = require('express');
const { getDashboardStats } = require('../controllers/dashboardController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', protect, restrictTo('student'), getDashboardStats);

module.exports = router;
