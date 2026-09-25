'use strict';

const express = require('express');
const router = express.Router();
const attentionController = require('../controllers/attentionController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.post('/start', attentionController.startAttention);
router.post('/events', attentionController.logEvents);
router.post('/end', attentionController.endAttention);

module.exports = router;
