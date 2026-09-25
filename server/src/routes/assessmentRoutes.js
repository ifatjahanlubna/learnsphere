'use strict';

const express = require('express');
const assessmentController = require('../controllers/assessmentController');
const { protect } = require('../middleware/authMiddleware');

const { validate, validators } = require('../middleware/validationMiddleware');

const router = express.Router();

// All routes here are protected
router.use(protect);

const createSessionSchema = validate({
  subject_id: [validators.required(), validators.isUUID()],
  topic_id: [validators.required(), validators.isUUID()],
  subtopic_id: [validators.required(), validators.isUUID()],
  difficulty: [validators.required(), validators.isEnum(['beginner', 'intermediate', 'advanced'])]
});

const saveAnswerSchema = validate({
  question_id: [validators.required(), validators.isUUID()],
  selected_answer: [validators.required()]
});

router.post('/', createSessionSchema, assessmentController.createSession);
router.post('/:id/answers', saveAnswerSchema, assessmentController.saveAnswer);
router.post('/:id/submit', assessmentController.submitAssessment);
router.get('/:id/result', assessmentController.getResults);
router.post('/:id/analyze', assessmentController.analyzeWeaknesses);
router.get('/me/weaknesses', assessmentController.analyzeWeaknesses);

module.exports = router;
