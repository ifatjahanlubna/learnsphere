'use strict';

const express = require('express');
const router = express.Router();

const { protect, restrictTo } = require('../middleware/authMiddleware');
const adminController = require('../controllers/adminController');

const { validate, validators } = require('../middleware/validationMiddleware');

// All admin routes are protected and restricted to administrators
router.use(protect, restrictTo('admin'));

// ─── Schema Rules ─────────────────────────────────────────────────────────────
const subjectSchema = validate({
  name: [validators.required(), validators.minLength(2)]
});

const topicSchema = validate({
  name: [validators.required(), validators.minLength(2)],
  subject_id: [validators.required(), validators.isUUID()]
});

const subtopicSchema = validate({
  name: [validators.required(), validators.minLength(2)],
  topic_id: [validators.required(), validators.isUUID()],
  sequence_no: [validators.isInteger()]
});

const videoImportSchema = validate({
  subtopic_id: [validators.required(), validators.isUUID()],
  title: [validators.required(), validators.minLength(2)],
  internal_video_url: [validators.required()],
  difficulty: [validators.required(), validators.isEnum(['beginner', 'intermediate', 'advanced'])],
  duration_minutes: [validators.required(), validators.isInteger()]
});

const questionSchema = validate({
  subtopic_id: [validators.required(), validators.isUUID()],
  question_text: [validators.required(), validators.minLength(3)],
  options: [validators.required()],
  difficulty: [validators.required(), validators.isEnum(['beginner', 'intermediate', 'advanced'])],
  correct_answer: [validators.required()]
});

// ─── Subject Admin CRUD ──────────────────────────────────────────────────────
router.post('/subjects', subjectSchema, adminController.createSubject);
router.patch('/subjects/:id', adminController.updateSubject);
router.delete('/subjects/:id', adminController.deleteSubject);

// ─── Topic Admin CRUD ────────────────────────────────────────────────────────
router.post('/topics', topicSchema, adminController.createTopic);
router.patch('/topics/:id', adminController.updateTopic);
router.delete('/topics/:id', adminController.deleteTopic);

// ─── Subtopic Admin CRUD ─────────────────────────────────────────────────────
router.post('/subtopics', subtopicSchema, adminController.createSubtopic);
router.patch('/subtopics/:id', adminController.updateSubtopic);
router.delete('/subtopics/:id', adminController.deleteSubtopic);

// ─── Video Importing ─────────────────────────────────────────────────────────
router.get('/youtube/search', adminController.searchYouTube);
router.post('/videos', videoImportSchema, adminController.importVideo);
router.delete('/videos/:id', adminController.deleteVideo);

// ─── Question Admin CRUD ─────────────────────────────────────────────────────
router.get('/questions', adminController.getQuestionsBySubtopic);
router.post('/questions', questionSchema, adminController.createQuestion);
router.delete('/questions/:id', adminController.deleteQuestion);


// ─── Analytics & Telemetry ───────────────────────────────────────────────────
router.get('/analytics', adminController.getAdminAnalytics);

module.exports = router;
