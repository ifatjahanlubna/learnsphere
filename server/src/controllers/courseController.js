'use strict';

const {
  GeneratedCourse,
  CourseModule,
  ModuleVideo,
  AssessmentSession,
  AssessmentLog,
  Question,
  Subtopic,
  Topic,
  UniversityCourseVideo,
  ActivityLog,
  ResourceCompletion, 
  RoadmapSession,
  RoadmapPlan,
  CourseProgress,
} = require('../models');

/**
 * Helper to perform gap analysis & automatically generate a personalized course playlist
 */
const buildPersonalizedCourseInternal = async (userId, assessmentId) => {
  const session = await AssessmentSession.findOne({
    where: { id: assessmentId, user_id: userId },
    include: [{ model: Topic, as: 'topic' }],
  });

  if (!session) {
    throw new Error('Assessment session not found.');
  }

  if (session.status !== 'completed') {
    throw new Error('Assessment session must be completed first.');
  }

  // --- FIX: Delete ALL courses for this subtopic ---
  // Find ALL completed assessments for this user on this subtopic
  const allAssessmentsOnSubtopic = await AssessmentSession.findAll({
    where: {
      user_id: userId,
      subtopic_id: session.subtopic_id,
      status: 'completed'
    },
    attributes: ['id']
  });

  const assessmentIds = allAssessmentsOnSubtopic.map(a => a.id);

  // Delete ALL courses linked to ANY assessment on this subtopic
  if (assessmentIds.length > 0) {
    // First, get all courses to delete
    const coursesToDelete = await GeneratedCourse.findAll({
      where: {
        user_id: userId,
        assessment_id: assessmentIds
      },
      include: [{
        model: CourseModule,
        as: 'modules',
        include: [{
          model: ModuleVideo,
          as: 'moduleVideos'
        }]
      }]
    });

    // Collect all video IDs from these courses
    const videoIds = [];
    for (const course of coursesToDelete) {
      for (const mod of course.modules || []) {
        for (const mv of mod.moduleVideos || []) {
          videoIds.push(mv.video_id);
        }
      }
    }

    // Delete ResourceCompletion records for these videos (if they exist)
    if (videoIds.length > 0) {
      await ResourceCompletion.destroy({
        where: {
          user_id: userId,
          video_id: videoIds
        }
      });
    }

    // Delete the courses (this will cascade delete modules and module videos)
    for (const course of coursesToDelete) {
      await course.destroy();
    }
  }
  

  // Fetch the target subtopic selected for this assessment session
  const targetSubtopic = await Subtopic.findByPk(session.subtopic_id);
  const topicName = session.topic ? session.topic.name : 'Curriculum';
  const subtopicName = targetSubtopic ? targetSubtopic.name : topicName;

  // Create a new GeneratedCourse
  const course = await GeneratedCourse.create({
    user_id: userId,
    assessment_id: assessmentId,
    title: `Personalized ${subtopicName} Course`,
  });

  // Strictly include ONLY the target subtopic selected for this assessment session
  const subtopics = targetSubtopic ? [targetSubtopic] : [];

  let moduleOrder = 1;

  for (const sub of subtopics) {
    let level = 'moderate';

    // Evaluate level directly from current assessment score
    const score = parseFloat(session.score);
    if (score < 70) {
      level = 'weak';
    } else if (score <= 85) {
      level = 'moderate';
    } else {
      level = 'strong';
    }

    // Fetch assessment logs to find student's specific question gaps
    const logs = await AssessmentLog.findAll({
      where: { assessment_session_id: session.id },
      include: [{ model: Question, as: 'question' }],
    });

    const missedQuestions = logs
      .filter((l) => !l.is_correct)
      .map((l) => ({
        question_text: l.question?.question_text || '',
        explanation: l.question?.explanation || '',
        user_answer: l.selected_answer,
        correct_answer: l.question?.correct_answer,
      }));

    // Fetch candidate videos strictly belonging to this subtopic in database
    let candidateVideos = await UniversityCourseVideo.findAll({
      where: { subtopic_id: sub.id },
    });

    if (candidateVideos.length === 0) {
      // Fallback: search videos by title matching subtopic name keywords
      const { Op } = require('sequelize');
      const keywords = sub.name.split(/\s+/).filter((w) => w.length > 2 && w.toLowerCase() !== 'and');
      if (keywords.length > 0) {
        const keywordConditions = keywords.map((kw) => ({
          title: { [Op.iLike || Op.like]: `%${kw}%` },
        }));
        candidateVideos = await UniversityCourseVideo.findAll({
          where: { [Op.or]: keywordConditions },
        });
      }
    }

    // If score >= 60%, filter out lower difficulty level videos
    const diffWeight = { beginner: 1, intermediate: 2, advanced: 3 };
    const sessionDiffLevel = diffWeight[(session.difficulty || 'intermediate').toLowerCase()] || 2;
    const scoreVal = parseFloat(session.score || 0);

    if (scoreVal >= 60) {
      candidateVideos = candidateVideos.filter((v) => {
        const vLevel = diffWeight[(v.difficulty || 'intermediate').toLowerCase()] || 2;
        return vLevel >= sessionDiffLevel;
      });
    }

    let selectedVideos = [];

    if (candidateVideos.length > 0 && missedQuestions.length > 0) {
      // Extract clean words from missed questions & explanations
      const stopWords = new Set(['what', 'which', 'where', 'when', 'with', 'from', 'that', 'this', 'have', 'been', 'would', 'could', 'should', 'about', 'select', 'choose', 'option', 'correct', 'answer', 'following', 'true', 'false', 'is', 'are', 'was', 'were', 'the', 'a', 'an', 'in', 'on', 'of', 'for', 'to', 'and', 'or', 'not']);

      const extractedPhrases = [];
      missedQuestions.forEach((q) => {
        const text = `${q.question_text || ''} ${q.explanation || ''}`.toLowerCase();
        const words = text.split(/[^a-zA-Z0-9]+/).filter((w) => w.length > 2 && !stopWords.has(w));
        
        // Generate adjacent 2-word key phrases
        for (let i = 0; i < words.length - 1; i++) {
          const phrase = `${words[i]} ${words[i + 1]}`;
          extractedPhrases.push(phrase);
        }
      });

      const uniquePhrases = Array.from(new Set(extractedPhrases));

      if (uniquePhrases.length > 0) {
        // Rank candidate videos strictly based on 2-word key phrase matches in title or description
        const scoredVideos = candidateVideos.map((v) => {
          const videoTitle = (v.title || '').toLowerCase();
          const videoDesc = (v.description || '').toLowerCase();
          const videoText = `${videoTitle} ${videoDesc}`;
          
          // Match count of 2-word key phrases
          const matchCount = uniquePhrases.reduce((count, phrase) => {
            return count + (videoText.includes(phrase) ? 1 : 0);
          }, 0);
          
          return { video: v, matchCount };
        });

        const matchingVideos = scoredVideos.filter((item) => item.matchCount > 0);
        if (matchingVideos.length > 0) {
          matchingVideos.sort((a, b) => b.matchCount - a.matchCount);
          selectedVideos = matchingVideos.map((item) => item.video);
        } else {
          // Strict fallback: sort candidate videos by title similarity to subtopic name
          selectedVideos = candidateVideos;
        }
      } else {
        selectedVideos = candidateVideos;
      }
    } else if (candidateVideos.length > 0) {
      selectedVideos = candidateVideos;
    }

    if (selectedVideos.length === 0) {
      continue;
    }

    // Create CourseModule for identified gap topic/subtopic
    const moduleItem = await CourseModule.create({
      course_id: course.id,
      subtopic_id: sub.id,
      emphasis_level: level,
      module_order: moduleOrder++,
    });

    const difficultyOrder = { beginner: 1, intermediate: 2, advanced: 3 };
    selectedVideos.sort((a, b) => {
      const weightA = difficultyOrder[(a.difficulty || '').toLowerCase()] || 2;
      const weightB = difficultyOrder[(b.difficulty || '').toLowerCase()] || 2;
      return weightA - weightB;
    });

    let videoOrder = 1;
    for (const video of selectedVideos) {
      await ModuleVideo.create({
        module_id: moduleItem.id,
        video_id: video.id,
        video_order: videoOrder++,
      });
    }
  }

  // Fetch fully constructed course with nested modules and videos
  const fullCourse = await GeneratedCourse.findOne({
    where: { id: course.id },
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
          },
        ],
      },
    ],
  });

  const difficultyOrder = { beginner: 1, intermediate: 2, advanced: 3 };
  if (fullCourse && fullCourse.modules) {
    fullCourse.modules.forEach((mod) => {
      if (mod.moduleVideos) {
        mod.moduleVideos.sort((a, b) => {
          const diffA = a.video?.difficulty || 'intermediate';
          const diffB = b.video?.difficulty || 'intermediate';
          return (difficultyOrder[diffA.toLowerCase()] || 2) - (difficultyOrder[diffB.toLowerCase()] || 2);
        });
      }
    });
  }

  // Create an ActivityLog
  await ActivityLog.create({
    user_id: userId,
    activity_type: 'course_generated',
    metadata_json: {
      course_id: course.id,
      title: course.title,
    },
    duration_minutes: 0,
  });

  return fullCourse;
};

/**
 * Generate a personalized course from an assessment session (UC-06)
 * Body: { assessment_id }
 */
const generateCourse = async (req, res, next) => {
  try {
    const { assessment_id } = req.body;

    if (!assessment_id) {
      return res.status(400).json({ message: 'Assessment session ID is required.' });
    }

    const fullCourse = await buildPersonalizedCourseInternal(req.user.id, assessment_id);
    res.status(201).json(fullCourse);
  } catch (err) {
    if (err.message.includes('not found')) {
      return res.status(404).json({ message: err.message });
    }
    if (err.message.includes('must be completed')) {
      return res.status(400).json({ message: err.message });
    }
    next(err);
  }
};

/**
 * Get all generated courses for the logged-in student (UC-06)
 */
const getCourses = async (req, res, next) => {
  try {
    const courses = await GeneratedCourse.findAll({
      where: { user_id: req.user.id },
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
          ],
        },
      ],
      order: [['created_at', 'DESC']],
    });

    // compute completion % per course
    const completions = await ResourceCompletion.findAll({ where: { user_id: req.user.id } });
    const completedVideoIds = new Set(completions.map((c) => c.video_id));

    const coursesWithProgress = courses.map((c) => {
      const json = c.toJSON();
      let total = 0, completed = 0;
      for (const mod of json.modules || []) {
        for (const mv of mod.moduleVideos || []) {
          if (mv.video) {
            total++;
            if (completedVideoIds.has(mv.video.id)) completed++;
          }
        }
      }
      json.completionPercent = total > 0 ? Math.round((completed / total) * 100) : 0;
      return json;
    });

    res.json(coursesWithProgress);   
  } catch (err) {
    next(err);
  }
};

/**
 * Delete a generated course (and all its modules/videos via CASCADE)
 */
const deleteCourse = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Find the course belonging to this user
    const course = await GeneratedCourse.findOne({
      where: { id, user_id: userId },
      include: [
        {
          model: CourseModule,
          as: 'modules',
          include: [
            {
              model: ModuleVideo,
              as: 'moduleVideos'
            }
          ]
        }
      ]
    });

    if (!course) {
      return res.status(404).json({ message: 'Course not found.' });
    }

    // Collect all video IDs from this course
    const videoIds = [];
    for (const mod of course.modules || []) {
      for (const mv of mod.moduleVideos || []) {
        videoIds.push(mv.video_id);
      }
    }

    // Delete ResourceCompletion records for these videos
    if (videoIds.length > 0) {
      await ResourceCompletion.destroy({
        where: {
          user_id: userId,
          video_id: videoIds,
          course_id: id
        }
      });
    }

    // Delete RoadmapSession and RoadmapPlan for this course
    const roadmapSession = await RoadmapSession.findOne({
      where: { course_id: id, user_id: userId }
    });

    if (roadmapSession) {
      await RoadmapPlan.destroy({
        where: { roadmap_session_id: roadmapSession.id }
      });
      await roadmapSession.destroy();
    }

    // Delete CourseProgress records
    await CourseProgress.destroy({
      where: { course_id: id, user_id: userId }
    });

    // Delete the course (this will cascade delete modules and module videos)
    await course.destroy();

    // Log the deletion
    await ActivityLog.create({
      user_id: userId,
      activity_type: 'course_deleted',
      metadata_json: {
        course_id: id,
        course_title: course.title
      },
      duration_minutes: 0,
    });

    return res.status(200).json({ 
      message: 'Course deleted successfully.',
      courseId: id,
      courseTitle: course.title
    });
  } catch (err) {
    console.error('Error deleting course:', err);
    return res.status(500).json({ 
      message: 'Failed to delete course. Please try again.',
      error: err.message 
    });
  }
};

/**
 * Get detailed customized course playlist (UC-06)
 * Params: id (course ID)
 */
const getCourseDetails = async (req, res, next) => {
  try {
    const { id } = req.params;

    const course = await GeneratedCourse.findOne({
      where: { id, user_id: req.user.id },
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
            },
          ],
        },
      ],
      order: [
        [{ model: CourseModule, as: 'modules' }, 'module_order', 'ASC'],
        [{ model: CourseModule, as: 'modules' }, { model: ModuleVideo, as: 'moduleVideos' }, 'video_order', 'ASC'],
      ],
    });

    if (!course) {
      return res.status(404).json({ message: 'Generated course not found.' });
    }

    const difficultyOrder = { beginner: 1, intermediate: 2, advanced: 3 };
    if (course && course.modules) {
      course.modules.forEach((mod) => {
        if (mod.moduleVideos) {
          mod.moduleVideos.sort((a, b) => {
            const diffA = a.video?.difficulty || 'intermediate';
            const diffB = b.video?.difficulty || 'intermediate';
            return (difficultyOrder[diffA.toLowerCase()] || 2) - (difficultyOrder[diffB.toLowerCase()] || 2);
          });
        }
      });
    }

    // attach completion status to each video
    const completions = await ResourceCompletion.findAll({ where: { user_id: req.user.id, course_id: id } });
    const completedVideoIds = new Set(completions.map((c) => c.video_id));

    const courseJson = course.toJSON();
    for (const mod of courseJson.modules || []) {
      for (const mv of mod.moduleVideos || []) {
        if (mv.video) {
          mv.video.isCompleted = completedVideoIds.has(mv.video.id);
        }
      }
    }

    res.json(courseJson);
  } catch (err) {
    next(err);
  }
};

/**
 * Generate a new roadmap for a course (only when user clicks Generate button)
 * Params: id (course ID)
 * Body: { timeframe_days }
 */
const generateRoadmapForCourse = async (req, res, next) => {
  try {
    const { id } = req.params;
    const timeframeDays = parseInt(req.body.timeframe_days, 10) || 7;
    const userId = req.user.id;

    // Check if course exists and belongs to user
    const course = await GeneratedCourse.findOne({
      where: { id, user_id: userId },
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
              attributes: ['name'],
            },
          ],
        },
      ],
      order: [
        [{ model: CourseModule, as: 'modules' }, 'module_order', 'ASC'],
        [{ model: CourseModule, as: 'modules' }, { model: ModuleVideo, as: 'moduleVideos' }, 'video_order', 'ASC'],
      ],
    });

    if (!course) {
      return res.status(404).json({ message: 'Course not found.' });
    }

    // Flatten all videos into a single ordered list of roadmap nodes
    const roadmapNodes = [];
    for (const mod of (course.modules || [])) {
      for (const mv of (mod.moduleVideos || [])) {
        if (mv.video) {
          roadmapNodes.push({
            id: mv.id,
            videoId: mv.video.id,
            title: mv.video.title,
            subtopic: mod.subtopic ? mod.subtopic.name : '',
            videoUrl: mv.video.internal_video_url,
            difficulty: mv.video.difficulty,
            duration: mv.video.duration_minutes,
          });
        }
      }
    }

    if (roadmapNodes.length === 0) {
      return res.status(400).json({ 
        message: 'No videos found in this course to generate a roadmap.' 
      });
    }

    // Check if a roadmap already exists - if so, update it instead of creating new
    let roadmapSession = await RoadmapSession.findOne({
      where: { user_id: userId, course_id: id },
    });

    if (!roadmapSession) {
      roadmapSession = await RoadmapSession.create({
        user_id: userId,
        course_id: id,
        timeframe_days: timeframeDays,
        status: 'active',
      });
    } else {
      roadmapSession.timeframe_days = timeframeDays;
      await roadmapSession.save();
    }

    // Build the day-keyed distribution plan
    const total = roadmapNodes.length;
    const distribution_plan = {};
    roadmapNodes.forEach((node, i) => {
      let day;
      if (total >= timeframeDays) {
        const base = Math.floor(total / timeframeDays);
        const rem = total % timeframeDays;
        const threshold = rem * (base + 1);
        day = i < threshold
          ? Math.floor(i / (base + 1)) + 1
          : rem + Math.floor((i - threshold) / base) + 1;
      } else {
        day = Math.floor((i * timeframeDays) / total) + 1;
      }
      const key = String(day);
      if (!distribution_plan[key]) distribution_plan[key] = [];
      distribution_plan[key].push(node.videoId);
    });

    // Upsert the plan
    const existingPlan = await RoadmapPlan.findOne({
      where: { roadmap_session_id: roadmapSession.id },
    });

    if (!existingPlan) {
      await RoadmapPlan.create({
        roadmap_session_id: roadmapSession.id,
        distribution_plan,
        total_resources: total,
        resources_per_day: Math.ceil(total / timeframeDays),
      });
    } else {
      existingPlan.distribution_plan = distribution_plan;
      existingPlan.total_resources = total;
      existingPlan.resources_per_day = Math.ceil(total / timeframeDays);
      await existingPlan.save();
    }

    // Log the generation
    await ActivityLog.create({
      user_id: userId,
      activity_type: 'roadmap_generated',
      metadata_json: {
        course_id: id,
        course_title: course.title,
        timeframe_days: timeframeDays,
        total_resources: total,
      },
      duration_minutes: 0,
    });

    // Return the generated roadmap
    return res.status(201).json({
      message: 'Roadmap generated successfully.',
      courseId: course.id,
      courseTitle: course.title,
      timeframeDays,
      roadmapNodes: roadmapNodes.map(node => ({
        ...node,
        isCompleted: false // New roadmap, nothing is completed yet
      })),
    });
  } catch (err) {
    console.error('Error generating roadmap:', err);
    return res.status(500).json({ 
      message: 'Failed to generate roadmap. Please try again.',
      error: err.message 
    });
  }
};

/**
 * Get roadmap nodes for a specific course (READ ONLY - does NOT auto-create)
 * Params: id (course ID)
 * Query: timeframe_days (optional), checkOnly (optional)
 */
const getRoadmapForCourse = async (req, res, next) => {
  try {
    const { id } = req.params;
    const timeframeDays = parseInt(req.query.timeframe_days, 10) || 7;
    const { checkOnly } = req.query;

    const course = await GeneratedCourse.findOne({
      where: { id, user_id: req.user.id },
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
              attributes: ['name'],
            },
          ],
        },
      ],
      order: [
        [{ model: CourseModule, as: 'modules' }, 'module_order', 'ASC'],
        [{ model: CourseModule, as: 'modules' }, { model: ModuleVideo, as: 'moduleVideos' }, 'video_order', 'ASC'],
      ],
    });

    if (!course) {
      return res.status(404).json({ message: 'Course not found.' });
    }

    // ✅ If checkOnly is true, just return whether a roadmap exists
    if (checkOnly === 'true') {
      const roadmapSession = await RoadmapSession.findOne({
        where: { user_id: req.user.id, course_id: id },
      });
      return res.json({ 
        exists: !!roadmapSession,
      });
    }

    // Check if roadmap exists first - DO NOT auto-create
    let roadmapSession = await RoadmapSession.findOne({
      where: { user_id: req.user.id, course_id: id },
    });

    if (!roadmapSession) {
      return res.status(404).json({ 
        message: 'No roadmap generated yet. Click Generate to create one.',
        roadmapNodes: []
      });
    }

    // Flatten all videos into a single ordered list of roadmap nodes
    const roadmapNodes = [];
    for (const mod of (course.modules || [])) {
      for (const mv of (mod.moduleVideos || [])) {
        if (mv.video) {
          roadmapNodes.push({
            id: mv.id,
            videoId: mv.video.id,
            title: mv.video.title,
            subtopic: mod.subtopic ? mod.subtopic.name : '',
            videoUrl: mv.video.internal_video_url,
            difficulty: mv.video.difficulty,
            duration: mv.video.duration_minutes,
          });
        }
      }
    }

    // Check completion status
    if (roadmapNodes.length > 0) {
      const completions = await ResourceCompletion.findAll({
        where: { 
          user_id: req.user.id, 
          video_id: roadmapNodes.map((n) => n.videoId),
          course_id: id
        },
      });
      const completedSet = new Set(completions.map((c) => c.video_id));
      roadmapNodes.forEach((node) => {
        node.isCompleted = completedSet.has(node.videoId);
      });
    }

    // Sort by difficulty
    const difficultyOrder = { beginner: 1, intermediate: 2, advanced: 3 };
    roadmapNodes.sort((a, b) => {
      const diffA = a.difficulty || 'intermediate';
      const diffB = b.difficulty || 'intermediate';
      return (difficultyOrder[diffA.toLowerCase()] || 2) - (difficultyOrder[diffB.toLowerCase()] || 2);
    });

    res.json({
      courseId: course.id,
      courseTitle: course.title,
      roadmapNodes,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get merged roadmap nodes for multiple selected courses
 * Body: { courseIds: string[] }
 * Query: timeframe_days (optional)
 */
const getMergedRoadmap = async (req, res, next) => {
  try {
    const { courseIds } = req.body;
    const timeframeDays = parseInt(req.query.timeframe_days, 10) || 7;

    if (!courseIds || !Array.isArray(courseIds) || courseIds.length === 0) {
      return res
        .status(400)
        .json({ message: "At least one course ID must be provided." });
    }

    const courses = await GeneratedCourse.findAll({
      where: {
        id: courseIds,
        user_id: req.user.id,
      },
      include: [
        {
          model: CourseModule,
          as: "modules",
          include: [
            {
              model: ModuleVideo,
              as: "moduleVideos",
              include: [{ model: UniversityCourseVideo, as: "video" }],
            },
            {
              model: Subtopic,
              as: "subtopic",
              attributes: ["name"],
            },
          ],
        },
      ],
      order: [
        [{ model: CourseModule, as: "modules" }, "module_order", "ASC"],
        [
          { model: CourseModule, as: "modules" },
          { model: ModuleVideo, as: "moduleVideos" },
          "video_order",
          "ASC",
        ],
      ],
    });

    if (courses.length === 0) {
      return res.status(404).json({ message: "No matching courses found." });
    }

    const roadmapNodes = [];
    const seenVideoIds = new Set();

    for (const course of courses) {
      for (const mod of course.modules || []) {
        for (const mv of mod.moduleVideos || []) {
          if (mv.video && !seenVideoIds.has(mv.video.id)) {
            seenVideoIds.add(mv.video.id);
            roadmapNodes.push({
              id: mv.id,
              videoId: mv.video.id,
              courseId: course.id,
              courseTitle: course.title,
              title: mv.video.title,
              subtopic: mod.subtopic ? mod.subtopic.name : "",
              videoUrl: mv.video.internal_video_url,
              difficulty: mv.video.difficulty,
              duration: mv.video.duration_minutes,
            });
          }
        }
      }
    }

    if (roadmapNodes.length === 0) {
      return res.status(404).json({ message: "No videos found in selected courses." });
    }

    // Check completion status
    if (roadmapNodes.length > 0) {
      const completions = await ResourceCompletion.findAll({
        where: {
          user_id: req.user.id,
          video_id: roadmapNodes.map((n) => n.videoId),
        },
      });
      const completedSet = new Set(completions.map((c) => c.video_id));
      roadmapNodes.forEach((node) => {
        node.isCompleted = completedSet.has(node.videoId);
      });
    }

    // Sort by difficulty
    const difficultyOrder = { beginner: 1, intermediate: 2, advanced: 3 };
    roadmapNodes.sort((a, b) => {
      const diffA = a.difficulty || "intermediate";
      const diffB = b.difficulty || "intermediate";
      return (
        (difficultyOrder[diffA.toLowerCase()] || 2) -
        (difficultyOrder[diffB.toLowerCase()] || 2)
      );
    });

    // Build the day-keyed distribution plan
    const total = roadmapNodes.length;
    const distribution_plan = {};
    roadmapNodes.forEach((node, i) => {
      let day;
      if (total >= timeframeDays) {
        const base = Math.floor(total / timeframeDays);
        const rem = total % timeframeDays;
        const threshold = rem * (base + 1);
        day = i < threshold
          ? Math.floor(i / (base + 1)) + 1
          : rem + Math.floor((i - threshold) / base) + 1;
      } else {
        day = Math.floor((i * timeframeDays) / total) + 1;
      }
      const key = String(day);
      if (!distribution_plan[key]) distribution_plan[key] = [];
      distribution_plan[key].push(node.videoId);
    });

    // Create/Update roadmap sessions for each course
    for (const course of courses) {
      const courseNodes = roadmapNodes.filter((n) => n.courseId === course.id);
      if (courseNodes.length === 0) continue;

      let session = await RoadmapSession.findOne({
        where: { user_id: req.user.id, course_id: course.id },
      });
      
      if (!session) {
        session = await RoadmapSession.create({
          user_id: req.user.id,
          course_id: course.id,
          timeframe_days: timeframeDays,
          status: "active",
        });
      } else if (session.timeframe_days !== timeframeDays) {
        session.timeframe_days = timeframeDays;
        await session.save();
      }

      // Build course-specific distribution plan
      const courseDistribution = {};
      courseNodes.forEach((node) => {
        const gi = roadmapNodes.indexOf(node);
        let day;
        if (total >= timeframeDays) {
          const base = Math.floor(total / timeframeDays);
          const rem = total % timeframeDays;
          const threshold = rem * (base + 1);
          day = gi < threshold
            ? Math.floor(gi / (base + 1)) + 1
            : rem + Math.floor((gi - threshold) / base) + 1;
        } else {
          day = Math.floor((gi * timeframeDays) / total) + 1;
        }
        const key = String(day);
        if (!courseDistribution[key]) courseDistribution[key] = [];
        courseDistribution[key].push(node.videoId);
      });

      const existingPlan = await RoadmapPlan.findOne({
        where: { roadmap_session_id: session.id },
      });
      
      if (!existingPlan) {
        await RoadmapPlan.create({
          roadmap_session_id: session.id,
          distribution_plan: courseDistribution,
          total_resources: courseNodes.length,
          resources_per_day: Math.ceil(courseNodes.length / timeframeDays),
        });
      } else {
        existingPlan.distribution_plan = courseDistribution;
        existingPlan.total_resources = courseNodes.length;
        existingPlan.resources_per_day = Math.ceil(
          courseNodes.length / timeframeDays,
        );
        await existingPlan.save();
      }
    }

    res.json({
      courseId: "merged",
      courseTitle: `Merged Roadmap (${courses.length} Courses)`,
      timeframeDays,
      roadmapNodes,
    });
  } catch (err) {
    next(err);
  }
};

const markVideoComplete = async (req, res, next) => {
  try {
    const { videoId } = req.params;
    const { courseId } = req.body;
    const userId = req.user.id;

    if (!courseId) {
      return res.status(400).json({ error: 'courseId is required.' });
    }

    const video = await UniversityCourseVideo.findByPk(videoId);
    if (!video) {
      return res.status(404).json({ error: 'Video not found.' });
    }

    // Verify the course belongs to the user
    const course = await GeneratedCourse.findOne({
      where: { id: courseId, user_id: userId }
    });
    if (!course) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    // Avoid duplicate completion rows for the same video
    const existing = await ResourceCompletion.findOne({ 
      where: { user_id: userId, video_id: videoId, course_id: courseId } 
    });
    if (existing) {
      return res.status(200).json({ message: 'Already marked as completed.', alreadyCompleted: true });
    }

    await ResourceCompletion.create({ 
      user_id: userId, 
      video_id: videoId, 
      course_id: courseId 
    });

    await ActivityLog.create({
      user_id: userId,
      activity_type: 'video_watched',
      duration_minutes: video.duration_minutes || 5,
      metadata_json: { video_id: videoId, title: video.title },
    });

    return res.status(201).json({ message: 'Video marked as completed.' });
  } catch (err) {
    next(err);
  }
};

// ADD THIS — the "undo" side of the toggle
const unmarkVideoComplete = async (req, res, next) => {
  try {
    const { videoId } = req.params;
    const { courseId } = req.body;
    const userId = req.user.id;

    if (!courseId) {
      return res.status(400).json({ error: 'courseId is required.' });
    }

    await ResourceCompletion.destroy({ 
      where: { user_id: userId, video_id: videoId, course_id: courseId } 
    });
    return res.status(200).json({ message: 'Marked as not completed.', isCompleted: false });
  } catch (err) {
    next(err);
  }
};

/**
 * Delete a roadmap (RoadmapSession and RoadmapPlan) for a course
 * Params: id (course ID)
 */
const deleteRoadmap = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Verify the course belongs to the user
    const course = await GeneratedCourse.findOne({
      where: { id, user_id: userId }
    });

    if (!course) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    // Find and delete the roadmap session
    const roadmapSession = await RoadmapSession.findOne({
      where: { course_id: id, user_id: userId }
    });

    if (!roadmapSession) {
      return res.status(404).json({ error: 'Roadmap not found for this course.' });
    }

    // Delete the roadmap plan first (due to foreign key constraint)
    await RoadmapPlan.destroy({
      where: { roadmap_session_id: roadmapSession.id }
    });

    // Then delete the roadmap session
    await roadmapSession.destroy();

    return res.status(200).json({ 
      message: 'Roadmap deleted successfully.',
      courseId: id
    });
  } catch (err) {
    console.error('Error deleting roadmap:', err);
    return res.status(500).json({ error: 'Failed to delete roadmap.' });
  }
};

module.exports = {
  buildPersonalizedCourseInternal,
  generateCourse,
  getCourses,
  deleteCourse,
  getCourseDetails,
  generateRoadmapForCourse,
  getRoadmapForCourse,
  getMergedRoadmap,
  markVideoComplete, 
  unmarkVideoComplete,
  deleteRoadmap,
};