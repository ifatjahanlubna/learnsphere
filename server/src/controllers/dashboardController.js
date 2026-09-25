'use strict';

const {
  ActivityLog,
  ResourceCompletion,
  AssessmentSession,
  AssessmentLog,
  Subtopic,
  Topic,
  GeneratedCourse,
  CourseModule,
  ModuleVideo,
  UniversityCourseVideo,
  sequelize
} = require('../models');
const { Op } = require('sequelize');

/**
 * Get aggregated student dashboard metrics and logs
 */
const getDashboardStats = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const startOfWeek = new Date();
    startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
    startOfWeek.setHours(0, 0, 0, 0);

    // 1. Calculate study time (sum of duration_minutes in ActivityLogs)
    const timeSum = await ActivityLog.sum('duration_minutes', {
      where: {
        user_id: userId,
        activity_type: {
          [Op.in]: ['video_watched', 'study_session_joined', 'assessment_completed']
        },
        createdAt: { [Op.gte]: startOfWeek }
      }
    });
    const studyTimeMinutes = timeSum || 0;

    // 2. Count completed subtopics (unique subtopic completions)
    // REPLACE the previous completedSubtopicsCount block with this
    const userCourses = await GeneratedCourse.findAll({
      where: { user_id: userId },
      include: [
        {
          model: CourseModule,
          as: "modules",
          include: [{ model: ModuleVideo, as: "moduleVideos" }],
        },
      ],
    });

    const userCompletions = await ResourceCompletion.findAll({
      where: { user_id: userId },
    });
    const completedVideoIds = new Set(userCompletions.map((c) => c.video_id));

    // Group all video IDs by subtopic, across every course/attempt (handles retaken assessments)
    const videosBySubtopic = {};
    for (const course of userCourses) {
      for (const mod of course.modules || []) {
        if (!mod.subtopic_id) continue;
        if (!videosBySubtopic[mod.subtopic_id])
          videosBySubtopic[mod.subtopic_id] = new Set();
        for (const mv of mod.moduleVideos || []) {
          videosBySubtopic[mod.subtopic_id].add(mv.video_id);
        }
      }
    }

    let completedSubtopicsCount = 0;
    for (const subtopicId in videosBySubtopic) {
      const videoIds = [...videosBySubtopic[subtopicId]];
      if (
        videoIds.length > 0 &&
        videoIds.every((vid) => completedVideoIds.has(vid))
      ) {
        completedSubtopicsCount++;
      }
    }

    // 3. Current streak (days with consecutive activity)
    // Let's retrieve activity dates and calculate streak
    const logs = await ActivityLog.findAll({
      where: { user_id: userId },
      attributes: ['createdAt'],
      order: [['createdAt', 'DESC']]
    });

    let streakDays = 0;
    if (logs.length > 0) {
      const dates = [...new Set(logs.map(log => {
        const val = log.createdAt || log.created_at;
        return val ? new Date(val).toISOString().split('T')[0] : null;
      }).filter(Boolean))];

      let current = new Date();
      let todayStr = current.toISOString().split('T')[0];
      let yesterdayStr = new Date(current.setDate(current.getDate() - 1)).toISOString().split('T')[0];

      // Check if active today or yesterday
      if (dates.includes(todayStr) || dates.includes(yesterdayStr)) {
        streakDays = 1;
        let checkDate = new Date(dates.includes(todayStr) ? todayStr : yesterdayStr);
        
        while (true) {
          checkDate.setDate(checkDate.getDate() - 1);
          const checkStr = checkDate.toISOString().split('T')[0];
          if (dates.includes(checkStr)) {
            streakDays += 1;
          } else {
            break;
          }
        }
      }
    }

    // 4. Weakness snap (find subtopics with score < 70)
    const sessions = await AssessmentSession.findAll({
      where: { user_id: userId, status: 'completed' },
      order: [['createdAt', 'DESC']],
      include: [{ model: Subtopic, as: 'subtopic', attributes: ['name'] }]
    });

    const weaknessesMap = {};
    for (const session of sessions) {
      if (!weaknessesMap[session.subtopic_id]) {
        const accuracy = parseFloat(session.score);
        let level = 'strong';
        if (accuracy < 70) {
          level = 'weak';
        } else if (accuracy <= 85) {
          level = 'moderate';
        }
        weaknessesMap[session.subtopic_id] = {
          id: session.subtopic_id,
          subtopic: session.subtopic ? session.subtopic.name : 'Unknown',
          accuracy,
          level
        };
      }
    }

    const finalWeaknesses = Object.values(weaknessesMap);

    // 5. Dynamic Roadmap nodes
    let upcomingRoadmapNodes = [];
    const latestCourse = await GeneratedCourse.findOne({
      where: { user_id: userId },
      include: [
        {
          model: CourseModule,
          as: 'modules',
          include: [
            {
              model: ModuleVideo,
              as: 'moduleVideos',
              include: [{ model: UniversityCourseVideo, as: 'video' }],
            },
            {
              model: Subtopic,
              as: 'subtopic',
              attributes: ['name']
            },
          ],
        },
      ],
      order: [
        ['created_at', 'DESC'],
        [{ model: CourseModule, as: 'modules' }, 'module_order', 'ASC'],
      ],
    });

    if (latestCourse && latestCourse.modules) {
      let day = 1;
      let count = 0;
      for (const mod of latestCourse.modules) {
        if (mod.moduleVideos) {
          for (const mv of mod.moduleVideos) {
            if (mv.video) {
              upcomingRoadmapNodes.push({
                id: mv.id,
                title: mv.video.title,
                subtopic: mod.subtopic ? mod.subtopic.name : '',
                day: day,
                type: 'video',
              });
              count++;
              if (count % 3 === 0) {
                day++;
              }
            }
          }
        }
      }
    }


    res.status(200).json({
      studyTimeMinutes,
      topicsCompletedCount: completedSubtopicsCount || 0,
      streakDays: streakDays || 0,
      upcomingRoadmapNodes,
      weaknesses: finalWeaknesses,
      latestCourseId: latestCourse ? latestCourse.id : null,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getDashboardStats,
};
