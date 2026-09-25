'use strict';

const express = require('express');
const router = express.Router();
const studyBuddyController = require('../controllers/studyBuddyController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.get('/search', studyBuddyController.searchPeers);
router.get('/active', studyBuddyController.getActivePeers);
router.get('/requests/pending', studyBuddyController.getPendingRequests);
router.post('/requests', studyBuddyController.sendBuddyRequest);
router.patch('/requests/:id/accept', studyBuddyController.acceptBuddyRequest);
router.patch('/requests/:id/decline', studyBuddyController.declineBuddyRequest);
router.get('/', studyBuddyController.getActiveBuddies);
router.delete('/:buddyId', studyBuddyController.removeBuddy);

module.exports = router;
