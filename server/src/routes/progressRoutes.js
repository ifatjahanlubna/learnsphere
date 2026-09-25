'use strict';

const express = require('express');
const progressController = require('../controllers/progressController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect);

router.get('/', progressController.getProgressOverview);
router.delete('/activity-log', progressController.clearActivityLogs);

module.exports = router;