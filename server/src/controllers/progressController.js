'use strict';

const {
  AssessmentSession,
  Subtopic,
  GeneratedCourse,
  CourseModule,
  ModuleVideo,
  ResourceCompletion,
  ActivityLog,
} = require('../models');

const getProgressOverview = async (req, res, next) => {
  try {
    const userId = req.user.id;

    // 1. Full assessment history per subtopic, oldest to newest, for trend lines
    const allSessions = await AssessmentSession.findAll({
      where: { user_id: userId, status: 'completed' },
      order: [['createdAt', 'ASC']],
      include: [{ model: Subtopic, as: 'subtopic', attributes: ['name'] }],
    });

    const trendsBySubtopic = {};
    for (const s of allSessions) {
      const key = s.subtopic_id;
      if (!trendsBySubtopic[key]) {
        trendsBySubtopic[key] = { subtopic: s.subtopic ? s.subtopic.name : 'Unknown', attempts: [] };
      }
      trendsBySubtopic[key].attempts.push({
        score: parseFloat(s.score),
        date: s.createdAt,
      });
    }

    // 2. All generated courses with completion percentage
    const courses = await GeneratedCourse.findAll({
      where: { user_id: userId },
      order: [['createdAt', 'DESC']],
      include: [
        {
          model: CourseModule,
          as: 'modules',
          include: [{ model: ModuleVideo, as: 'moduleVideos' }],
        },
      ],
    });

    const completedVideoIds = new Set(
      (await ResourceCompletion.findAll({ where: { user_id: userId } })).map((r) => r.video_id)
    );

    const coursesWithProgress = courses.map((c) => {
      let totalVideos = 0;
      let completedVideos = 0;
      for (const mod of c.modules || []) {
        for (const mv of mod.moduleVideos || []) {
          totalVideos++;
          if (completedVideoIds.has(mv.video_id)) completedVideos++;
        }
      }
      return {
        id: c.id,
        title: c.title,
        createdAt: c.createdAt,
        totalVideos,
        completedVideos,
        completionPercent: totalVideos > 0 ? Math.round((completedVideos / totalVideos) * 100) : 0,
      };
    });

    // 3. Full paginated-ish activity log (last 50, not just 5)
    const fullActivityLog = await ActivityLog.findAll({
      where: { user_id: userId },
      order: [['createdAt', 'DESC']],
      limit: 50,
    });

    res.status(200).json({
      subtopicTrends: Object.values(trendsBySubtopic),
      courses: coursesWithProgress,
      activityLog: fullActivityLog,
    });
  } catch (err) {
    next(err);
  }
};

const clearActivityLogs = async (req, res, next) => {
  try {
    const userId = req.user.id;
    await ActivityLog.destroy({ where: { user_id: userId } });
    res.status(200).json({ message: 'Activity history cleared successfully.' });
  } catch (err) {
    next(err);
  }
};

module.exports = { getProgressOverview, clearActivityLogs };