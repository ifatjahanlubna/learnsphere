'use strict';

const { AssessmentSession, AssessmentLog, Question, Subtopic, Topic, Subject, ActivityLog } = require('../models');

/**
 * Start a new assessment session (UC-03)
 * Body: { subject_id, topic_id, subtopic_id, difficulty }
 */
const createSession = async (req, res, next) => {
  try {
    const { subject_id, topic_id, subtopic_id, difficulty } = req.body;

    // Validate BRULE-1: subject + topic + subtopic + difficulty must all be selected
    if (!subject_id || !topic_id || !subtopic_id || !difficulty) {
      return res.status(400).json({
        message: 'Subject, topic, subtopic, and difficulty must all be selected (BRULE-1).',
      });
    }

    // Ensure subtopic exists
    const subtopic = await Subtopic.findByPk(subtopic_id, {
      include: [
        {
          model: Topic,
          as: 'topic',
          include: [{ model: Subject, as: 'subject' }]
        }
      ]
    });
    if (!subtopic) {
      return res.status(404).json({ message: 'Subtopic not found' });
    }

    const sequelize = require('../config/db');

    // Fetch 10 random questions directly from database without AI
    let questions = await Question.findAll({
      where: { subtopic_id, difficulty },
      order: sequelize.random(),
      limit: 10
    });

    if (questions.length === 0) {
      questions = await Question.findAll({
        where: { subtopic_id },
        order: sequelize.random(),
        limit: 10
      });
    }

    // Filter duplicates by unique question ID
    const uniqueQuestionsMap = new Map();
    for (const q of questions) {
      if (!uniqueQuestionsMap.has(q.id)) {
        uniqueQuestionsMap.set(q.id, q);
      }
    }
    questions = Array.from(uniqueQuestionsMap.values());

    if (questions.length === 0) {
      return res.status(404).json({
        message: 'No questions found for this subtopic.',
      });
    }

    // Create assessment session
    const session = await AssessmentSession.create({
      user_id: req.user.id,
      subject_id,
      topic_id,
      subtopic_id,
      difficulty,
      status: 'in_progress',
    });

    // Pre-populate assessment logs for EXACTLY the questions served to this session
    for (const q of questions) {
      await AssessmentLog.create({
        assessment_session_id: session.id,
        question_id: q.id,
        selected_answer: null,
        is_correct: false,
      });
    }

    // Strip correct answers from questions before sending to client
    const clientQuestions = questions.map((q) => {
      const { correct_answer, ...stripped } = q.toJSON();
      return stripped;
    });

    res.status(201).json({
      session,
      questions: clientQuestions,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Autosave a single answer during assessment (UC-03)
 * Params: id (assessment session ID)
 * Body: { question_id, selected_answer }
 */
const saveAnswer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { question_id, selected_answer } = req.body;

    const session = await AssessmentSession.findOne({
      where: { id, user_id: req.user.id, status: 'in_progress' },
    });

    if (!session) {
      return res.status(404).json({ message: 'Active assessment session not found.' });
    }

    const question = await Question.findByPk(question_id);
    if (!question) {
      return res.status(404).json({ message: 'Question not found.' });
    }

    const is_correct = question.correct_answer === selected_answer;

    // Find or update assessment log for this session and question
    const [log, created] = await AssessmentLog.findOrCreate({
      where: { assessment_session_id: id, question_id },
      defaults: {
        selected_answer,
        is_correct,
      },
    });

    if (!created) {
      log.selected_answer = selected_answer;
      log.is_correct = is_correct;
      await log.save();
    }

    res.json({ message: 'Answer saved successfully', log });
  } catch (err) {
    next(err);
  }
};

/**
 * Submit / finalize assessment session (UC-04)
 * Params: id
 */
const submitAssessment = async (req, res, next) => {
  try {
    const { id } = req.params;

    const session = await AssessmentSession.findOne({
      where: { id, user_id: req.user.id, status: 'in_progress' },
    });

    if (!session) {
      return res.status(404).json({ message: 'Active assessment session not found.' });
    }

    // Get logs exclusively belonging to this assessment session
    const logs = await AssessmentLog.findAll({
      where: { assessment_session_id: id },
      include: [{ model: Question, as: 'question' }],
    });

    const totalQuestions = logs.length;
    if (totalQuestions === 0) {
      return res.status(500).json({ message: 'No questions logged for this session.' });
    }

    let correctCount = 0;
    for (const log of logs) {
      if (log.is_correct) correctCount++;
    }

    const score = (correctCount / totalQuestions) * 100;

    // Update session status & score
    session.status = 'completed';
    session.score = parseFloat(score.toFixed(2));

    // Fetch subtopic details for rule-based feedback
    const subtopic = await Subtopic.findByPk(session.subtopic_id);
    const subtopicName = subtopic ? subtopic.name : 'this subtopic';

    // Extract specific missed question topics/keywords dynamically
    const missedLogs = logs.filter((l) => !l.is_correct);
    const stopWords = new Set(['what', 'which', 'how', 'why', 'is', 'are', 'was', 'were', 'the', 'a', 'an', 'in', 'of', 'for', 'to', 'with', 'select', 'choose', 'find', 'does', 'do', 'did', 'about', 'from']);
    
    const missedConceptNames = missedLogs
      .map((l) => {
        const qText = (l.question?.question_text || '').trim();
        if (!qText) return null;
        // Clean non-alphanumeric and split into meaningful words
        const words = qText.toLowerCase().split(/[^a-zA-Z0-9]+/).filter((w) => w.length > 2 && !stopWords.has(w));
        // Take up to 3 key words to form clean topic name
        return words.length > 0 ? words.slice(0, 3).join(' ') : null;
      })
      .filter(Boolean);

    const uniqueMissedConcepts = Array.from(new Set(missedConceptNames));
    const specificWeaknessDetail = uniqueMissedConcepts.length > 0 
      ? `Specific concepts requiring practice: ${uniqueMissedConcepts.join(', ')}.`
      : '';

    let strengths = '';
    let weaknesses = '';
    let recommendations = [];

    if (session.score >= 80) {
      strengths = `Demonstrated strong mastery of ${subtopicName} concepts with a score of ${session.score}%.`;
      weaknesses = 'No major weaknesses identified in this assessment.';
      recommendations = [
        'Proceed to advanced topics in this curriculum.',
        'Help peers in study sessions by sharing your knowledge.',
        'Attempt higher difficulty level assessments.'
      ];
    } else if (session.score >= 50) {
      strengths = `Solid baseline understanding of ${subtopicName} basics.`;
      weaknesses = `Encountered difficulty with specific intermediate application questions in ${subtopicName}. ${specificWeaknessDetail}`;
      recommendations = [
        `Review the explanations for the ${totalQuestions - correctCount} missed question(s).`,
        'Watch targeted tutorial videos in your personalized course playlist.',
        'Re-take the assessment quiz to target 80%+ mastery.'
      ];
    } else {
      if (session.score === 0) {
        strengths = `No correct answers recorded in this session. A complete foundational review of ${subtopicName} is recommended.`;
      } else {
        strengths = `Initiated foundational learning in ${subtopicName}.`;
      }
      weaknesses = `Struggled with core concepts in ${subtopicName} (scored ${session.score}%). ${specificWeaknessDetail}`;
      recommendations = [
        'Re-watch beginner foundational videos in the study module.',
        'Carefully review every incorrect answer and detailed explanation.',
        'Schedule a collaborative study buddy session for peer practice.'
      ];
    }

    session.ai_analysis = {
      strengths,
      weaknesses,
      recommendations,
    };

    await session.save();

    // Create activity log
    await ActivityLog.create({
      user_id: req.user.id,
      activity_type: 'assessment_completed',
      metadata_json: {
        session_id: session.id,
        score: parseFloat(session.score), 
         score_percent: parseFloat(session.score),
        subtopic_name: subtopicName,
      },
      duration_minutes: 5,
    });

    res.json({
      message: 'Assessment submitted successfully.',
      session,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get graded scorecard (UC-04)
 * Params: id
 */
const getResults = async (req, res, next) => {
  try {
    const { id } = req.params;

    const session = await AssessmentSession.findOne({
      where: { id, user_id: req.user.id },
      include: [
        { model: Subject, as: 'subject', attributes: ['name'] },
        { model: Topic, as: 'topic', attributes: ['name'] },
        { model: Subtopic, as: 'subtopic', attributes: ['name'] },
      ],
    });

    if (!session) {
      return res.status(404).json({ message: 'Assessment session not found.' });
    }

    // Fetch logs exclusively created for this session
    const logs = await AssessmentLog.findAll({
      where: { assessment_session_id: id },
      include: [{ model: Question, as: 'question' }],
    });

    let detailedScorecard = [];
    if (logs.length > 0) {
      detailedScorecard = logs.map((log) => {
        const q = log.question || {};
        return {
          id: q.id || log.question_id,
          question_text: q.question_text || '',
          options: q.options || [],
          correct_answer: q.correct_answer || '',
          explanation: q.explanation || '',
          selected_answer: log.selected_answer,
          is_correct: log.is_correct,
        };
      });
    } else {
      // Fallback for sessions created prior to strict log binding
      const questions = await Question.findAll({
        where: { subtopic_id: session.subtopic_id, difficulty: session.difficulty },
        limit: 10,
      });

      detailedScorecard = questions.map((q) => ({
        id: q.id,
        question_text: q.question_text,
        options: q.options,
        correct_answer: q.correct_answer,
        explanation: q.explanation,
        selected_answer: null,
        is_correct: false,
      }));
    }

    res.json({
      session,
      scorecard: detailedScorecard,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Compute weaknesses dynamically (UC-05)
 */
const analyzeWeaknesses = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const sessions = await AssessmentSession.findAll({
      where: { user_id: userId, status: 'completed' },
      order: [['created_at', 'DESC']],
    });

    const subtopicMap = {};
    for (const session of sessions) {
      if (!subtopicMap[session.subtopic_id]) {
        subtopicMap[session.subtopic_id] = session;
      }
    }

    const weaknessList = [];
    for (const subtopicId of Object.keys(subtopicMap)) {
      const session = subtopicMap[subtopicId];
      const subtopic = await Subtopic.findByPk(subtopicId);
      if (!subtopic) continue;

      const accuracy = parseFloat(session.score);
      let level = 'strong';
      if (accuracy < 70) {
        level = 'weak';
      } else if (accuracy <= 85) {
        level = 'moderate';
      }

      weaknessList.push({
        subtopic_id: subtopicId,
        subtopic_name: subtopic.name,
        accuracy,
        level,
      });
    }

    res.json({ weaknesses: weaknessList });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createSession,
  saveAnswer,
  submitAssessment,
  getResults,
  analyzeWeaknesses,
};
