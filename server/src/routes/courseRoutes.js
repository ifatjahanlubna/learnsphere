'use strict';

const express = require('express');
const courseController = require('../controllers/courseController');
const { protect } = require('../middleware/authMiddleware');
const router = express.Router();

// All routes here are protected
router.use(protect);

router.post('/generate', courseController.generateCourse);
router.post('/merged-roadmap', courseController.getMergedRoadmap);
router.post('/videos/:videoId/complete', courseController.markVideoComplete);
router.delete('/videos/:videoId/complete', courseController.unmarkVideoComplete);
router.get('/', courseController.getCourses);
router.delete('/:id', courseController.deleteCourse);
router.get('/:id/roadmap', courseController.getRoadmapForCourse);
router.post('/:id/roadmap/generate', courseController.generateRoadmapForCourse); // NEW
router.delete('/:id/roadmap', courseController.deleteRoadmap);
router.get('/:id', courseController.getCourseDetails);

module.exports = router;