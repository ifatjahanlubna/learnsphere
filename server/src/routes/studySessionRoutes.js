'use strict';

const express = require('express');
const router = express.Router();
const studySessionController = require('../controllers/studySessionController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.post('/', studySessionController.createSession);
router.post('/:id/join', studySessionController.joinSession);
router.post('/:id/leave', studySessionController.leaveSession);
router.get('/:id', studySessionController.getSessionState);

module.exports = router;
