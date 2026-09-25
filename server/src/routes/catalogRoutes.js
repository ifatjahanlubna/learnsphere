'use strict';

const express = require('express');
const catalogController = require('../controllers/catalogController');

const router = express.Router();

router.get('/subjects', catalogController.getSubjects);
router.get('/subjects/:id/topics', catalogController.getSubjectTopics);
router.get('/topics/:id/subtopics', catalogController.getTopicSubtopics);
router.get('/subtopics/:id/videos', catalogController.getSubtopicVideos);
router.get('/search', catalogController.searchTopics);
router.get('/trending', catalogController.getTrendingSubtopics);  

module.exports = router;
