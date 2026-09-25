'use strict';
const { Op } = require('sequelize'); 

const {
  Subject,
  Topic,
  Subtopic,
  Question,
  UniversityCourseVideo,
  CourseModule,
  ModuleVideo,
  User,
  AssessmentSession,
  ActivityLog,
  GeneratedCourse,
  ResourceCompletion,
  LoginSession,
  sequelize
} = require('../models');

const { searchVideos } = require('../services/youtubeClient');

// Helper to handle standard API errors
const handleError = (res, err) => {
  console.error('[Admin Controller Error]:', err);
  return res.status(500).json({ error: err.message || 'Internal server error.' });
};

// ─── Subject CRUD ────────────────────────────────────────────────────────────

exports.createSubject = async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Subject name is required.' });
    }
    const subject = await Subject.create({ name, description });
    return res.status(201).json(subject);
  } catch (err) {
    return handleError(res, err);
  }
};

exports.updateSubject = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description } = req.body;
    const subject = await Subject.findByPk(id);
    if (!subject) {
      return res.status(404).json({ error: 'Subject not found.' });
    }
    await subject.update({ name, description });
    return res.status(200).json(subject);
  } catch (err) {
    return handleError(res, err);
  }
};

exports.deleteSubject = async (req, res) => {
  try {
    const { id } = req.params;
    const subject = await Subject.findByPk(id);
    if (!subject) {
      return res.status(404).json({ error: 'Subject not found.' });
    }

    // Safety Dependency Check: Block if any Topic references this Subject
    const topicCount = await Topic.count({ where: { subject_id: id } });
    if (topicCount > 0) {
      return res.status(400).json({
        error: `Cannot delete Subject: '${subject.name}' because it contains ${topicCount} dependent topic(s). Remove them first.`
      });
    }

    await subject.destroy();
    return res.status(200).json({ message: 'Subject deleted successfully.' });
  } catch (err) {
    return handleError(res, err);
  }
};

// ─── Topic CRUD ──────────────────────────────────────────────────────────────

exports.createTopic = async (req, res) => {
  try {
    const { name, description, subject_id } = req.body;
    if (!name || !subject_id) {
      return res.status(400).json({ error: 'Topic name and subject_id are required.' });
    }
    const subject = await Subject.findByPk(subject_id);
    if (!subject) {
      return res.status(404).json({ error: 'Subject not found.' });
    }

    const topic = await Topic.create({ name, description, subject_id });
    return res.status(201).json(topic);
  } catch (err) {
    return handleError(res, err);
  }
};

exports.updateTopic = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, subject_id } = req.body;
    const topic = await Topic.findByPk(id);
    if (!topic) {
      return res.status(404).json({ error: 'Topic not found.' });
    }
    if (subject_id) {
      const subject = await Subject.findByPk(subject_id);
      if (!subject) {
        return res.status(404).json({ error: 'Subject not found.' });
      }
    }
    await topic.update({ name, description, subject_id });
    return res.status(200).json(topic);
  } catch (err) {
    return handleError(res, err);
  }
};

exports.deleteTopic = async (req, res) => {
  try {
    const { id } = req.params;
    const topic = await Topic.findByPk(id);
    if (!topic) {
      return res.status(404).json({ error: 'Topic not found.' });
    }

    // Safety Dependency Check: Block if any Subtopic references this Topic
    const subtopicCount = await Subtopic.count({ where: { topic_id: id } });
    if (subtopicCount > 0) {
      return res.status(400).json({
        error: `Cannot delete Topic: '${topic.name}' because it contains ${subtopicCount} dependent subtopic(s). Remove them first.`
      });
    }

    await topic.destroy();
    return res.status(200).json({ message: 'Topic deleted successfully.' });
  } catch (err) {
    return handleError(res, err);
  }
};

// ─── Subtopic CRUD ───────────────────────────────────────────────────────────

exports.createSubtopic = async (req, res) => {
  try {
    const { name, description, topic_id } = req.body;
    let { sequence_no } = req.body;

    if (!name || !topic_id) {
      return res.status(400).json({ error: 'Subtopic name and topic_id are required.' });
    }
    const topic = await Topic.findByPk(topic_id);
    if (!topic) {
      return res.status(404).json({ error: 'Topic not found.' });
    }

    if (sequence_no === undefined || sequence_no === null) {
      const maxSeq = await Subtopic.max('sequence_no', { where: { topic_id } });
      sequence_no = maxSeq ? maxSeq + 1 : 1;
    }

    const subtopic = await Subtopic.create({ name, description, topic_id, sequence_no });
    return res.status(201).json(subtopic);
  } catch (err) {
    return handleError(res, err);
  }
};

exports.updateSubtopic = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, topic_id } = req.body;
    const subtopic = await Subtopic.findByPk(id);
    if (!subtopic) {
      return res.status(404).json({ error: 'Subtopic not found.' });
    }
    if (topic_id) {
      const topic = await Topic.findByPk(topic_id);
      if (!topic) {
        return res.status(404).json({ error: 'Topic not found.' });
      }
    }
    await subtopic.update({ name, description, topic_id });
    return res.status(200).json(subtopic);
  } catch (err) {
    return handleError(res, err);
  }
};

exports.deleteSubtopic = async (req, res) => {
  try {
    const { id } = req.params;
    const subtopic = await Subtopic.findByPk(id);
    if (!subtopic) {
      return res.status(404).json({ error: 'Subtopic not found.' });
    }

    // Safety Dependency Check: Block if Questions, Videos or Course Modules reference it
    const questionCount = await Question.count({ where: { subtopic_id: id } });
    const videoCount = await UniversityCourseVideo.count({ where: { subtopic_id: id } });
    const moduleCount = await CourseModule.count({ where: { subtopic_id: id } });

    if (questionCount > 0 || videoCount > 0 || moduleCount > 0) {
      return res.status(400).json({
        error: `Cannot delete Subtopic: '${subtopic.name}' because it contains dependent items: ${questionCount} question(s), ${videoCount} course video(s), and ${moduleCount} generated course module(s). Remove them first.`
      });
    }

    await subtopic.destroy();
    return res.status(200).json({ message: 'Subtopic deleted successfully.' });
  } catch (err) {
    return handleError(res, err);
  }
};

// ─── Video Importing ─────────────────────────────────────────────────────────

exports.searchYouTube = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q) {
      return res.status(400).json({ error: 'Search query is required.' });
    }
    const results = await searchVideos(q);
    return res.status(200).json(results);
  } catch (err) {
    return handleError(res, err);
  }
};

exports.importVideo = async (req, res) => {
  try {
    const { subtopic_id, title, internal_video_url, difficulty, duration_minutes } = req.body;
    if (!subtopic_id || !title || !internal_video_url || !difficulty || !duration_minutes) {
      return res.status(400).json({ error: 'Missing required video metadata values.' });
    }

    const subtopic = await Subtopic.findByPk(subtopic_id);
    if (!subtopic) {
      return res.status(404).json({ error: 'Subtopic not found.' });
    }

    const video = await UniversityCourseVideo.create({
      subtopic_id,
      title,
      provider: 'youtube',
      internal_video_url,
      difficulty,
      duration_minutes: parseInt(duration_minutes, 10)
    });

    return res.status(201).json(video);
  } catch (err) {
    return handleError(res, err);
  }
};

exports.deleteVideo = async (req, res) => {
  try {
    const { id } = req.params;
    const video = await UniversityCourseVideo.findByPk(id);
    if (!video) {
      return res.status(404).json({ error: 'Course video not found.' });
    }
    
    // Manually delete references from ModuleVideo (simulating CASCADE) to prevent Postgres RESTRICT errors
    await ModuleVideo.destroy({ where: { video_id: id } });

    await video.destroy();
    return res.status(200).json({ message: 'Course video removed successfully.' });
  } catch (err) {
    return handleError(res, err);
  }
};

// ─── Question CRUD ───────────────────────────────────────────────────────────

exports.getQuestionsBySubtopic = async (req, res) => {
  try {
    const { subtopic_id } = req.query;
    if (!subtopic_id) {
      return res.status(400).json({ error: 'subtopic_id query param is required.' });
    }
    const questions = await Question.findAll({
      where: { subtopic_id },
      order: [['created_at', 'DESC']]
    });
    return res.status(200).json(questions);
  } catch (err) {
    return handleError(res, err);
  }
};

exports.createQuestion = async (req, res) => {
  try {
    const { subtopic_id, question_text, options, difficulty, correct_answer, explanation } = req.body;

    const subtopic = await Subtopic.findByPk(subtopic_id);
    if (!subtopic) {
      return res.status(404).json({ error: 'Subtopic not found.' });
    }

    const newQuestion = await Question.create({
      subtopic_id,
      question_text,
      options,
      difficulty,
      correct_answer,
      explanation: explanation || ''
    });

    return res.status(201).json(newQuestion);
  } catch (err) {
    return handleError(res, err);
  }
};

exports.deleteQuestion = async (req, res) => {
  try {
    const { id } = req.params;
    const question = await Question.findByPk(id);
    if (!question) {
      return res.status(404).json({ error: 'Question not found.' });
    }

    // Safety dependency check: delete any assessment logs referencing this question first
    const { AssessmentLog } = require('../models');
    await AssessmentLog.destroy({ where: { question_id: id } });

    await question.destroy();
    return res.status(200).json({ message: 'Question deleted successfully.' });
  } catch (err) {
    return handleError(res, err);
  }
};

// ─── Analytics & Telemetry ───────────────────────────────────────────────────

exports.getAdminAnalytics = async (req, res) => {
  try {
    const { range = "week" } = req.query;

    // Calculate date range
    const now = new Date();
    let startDate = new Date();
    if (range === "week") {
      startDate.setDate(now.getDate() - 7);
    } else if (range === "month") {
      startDate.setMonth(now.getMonth() - 1);
    } else {
      startDate = new Date(0);
    }

    console.log(
      `[Analytics] Range: ${range}, Start Date: ${startDate.toISOString()}`,
    );

    // 1. Total students
    const totalStudents = await User.count({ where: { role: "student" } });

    // 2. Active today - using login_sessions with proper date comparison
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Count distinct users who logged in today (any status, just login_at today)
    const activeToday = await LoginSession.count({
      where: {
        login_at: {
          [Op.gte]: today,
          [Op.lt]: tomorrow,
        },
      },
      distinct: true,
      col: "user_id",
    });

    // 3. Total assessments completed (FILTERED BY DATE RANGE)
    const totalAssessments = await AssessmentSession.count({
      where: {
        status: "completed",
        created_at: { [Op.gte]: startDate },
      },
    });

    // 4. Average score (FILTERED BY DATE RANGE)
    const scoreResult = await AssessmentSession.findOne({
      attributes: [[sequelize.fn("AVG", sequelize.col("score")), "avgScore"]],
      where: {
        status: "completed",
        created_at: { [Op.gte]: startDate },
      },
    });
    const avgScore = parseFloat(scoreResult?.dataValues?.avgScore || 0).toFixed(
      1,
    );

    // 5. Total courses generated (FILTERED BY DATE RANGE)
    const totalCourses = await GeneratedCourse.count({
      where: {
        created_at: { [Op.gte]: startDate },
      },
    });

    // 6. Popular subtopics (FILTERED BY DATE RANGE)
    let popularSubtopics = [];
    try {
      const [results] = await sequelize.query(
        `
        SELECT 
          s.id,
          s.name,
          t.name as topic,
          sub.name as subject,
          COUNT(ass.id) as "assessmentCount"
        FROM assessment_sessions ass
        JOIN subtopics s ON ass.subtopic_id = s.id
        JOIN topics t ON s.topic_id = t.id
        JOIN subjects sub ON t.subject_id = sub.id
        WHERE ass.status = 'completed'
          AND ass.created_at >= :startDate
        GROUP BY s.id, s.name, t.name, sub.name
        ORDER BY "assessmentCount" DESC
        LIMIT 5
      `,
        {
          replacements: { startDate: startDate.toISOString() },
        },
      );
      popularSubtopics = results || [];
    } catch (err) {
      console.error("Popular subtopics query failed:", err.message);
      popularSubtopics = [];
    }

    // 7. Recent activity - FIXED
    let recentActivity = [];
    try {
      const logs = await ActivityLog.findAll({
        where: {
          created_at: { [Op.gte]: startDate },
          activity_type: {
            [Op.in]: [
              "assessment_completed",
              "course_generated",
              "study_session_joined",
              "video_watched",
            ],
          },
        },
        include: [{ model: User, as: "user", attributes: ["name"] }],
        order: [["created_at", "DESC"]],
        limit: 10,
      });

      recentActivity = logs.map((log) => {
        // Ensure we have a valid date
        let dateValue = log.created_at || log.createdAt;
        if (!dateValue) {
          dateValue = new Date();
        }
        // Convert to ISO string if it's a Date object
        const dateStr =
          dateValue instanceof Date
            ? dateValue.toISOString()
            : String(dateValue);

        return {
          id: log.id,
          activity_type: log.activity_type,
          user_name: log.user?.name || "Unknown",
          metadata_json: log.metadata_json || {},
          created_at: dateStr,
        };
      });
    } catch (err) {
      console.error("Recent activity query failed:", err.message);
      recentActivity = [];
    }

    // 8. Average course completion rate (FILTERED BY DATE RANGE)
    let completionRate = 0;
    try {
      const courses = await GeneratedCourse.findAll({
        where: {
          user_id: { [Op.ne]: null },
          created_at: { [Op.gte]: startDate },
        },
      });

      if (courses.length > 0) {
        const courseIds = courses.map((c) => c.id);
        const completions = await ResourceCompletion.findAll({
          where: { course_id: { [Op.in]: courseIds } },
        });
        const completionMap = {};
        completions.forEach((c) => {
          completionMap[c.video_id] = (completionMap[c.video_id] || 0) + 1;
        });

        let totalCompletion = 0;
        let courseCount = 0;

        for (const course of courses) {
          const modules = await CourseModule.findAll({
            where: { course_id: course.id },
            include: [{ model: ModuleVideo, as: "moduleVideos" }],
          });

          let total = 0;
          let completed = 0;
          for (const mod of modules) {
            for (const mv of mod.moduleVideos || []) {
              total++;
              if (completionMap[mv.video_id]) completed++;
            }
          }
          if (total > 0) {
            totalCompletion += (completed / total) * 100;
            courseCount++;
          }
        }
        completionRate =
          courseCount > 0 ? Math.round(totalCompletion / courseCount) : 0;
      }
    } catch (err) {
      console.error("Completion rate query failed:", err.message);
      completionRate = 0;
    }

    return res.status(200).json({
      metrics: {
        totalStudents,
        activeToday,
        totalAssessments,
        avgScore,
        totalCourses,
        completionRate,
      },
      popularSubtopics,
      recentActivity,
    });
  } catch (err) {
    console.error('[Admin Analytics Error]:', err);
    return res.status(500).json({ 
      error: 'Failed to fetch analytics. Please try again later.' 
    });
  }
};