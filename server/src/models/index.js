'use strict';

const sequelize = require('../config/db');

// Import all models
const User                    = require('./User');
const Subject                 = require('./Subject');
const Topic                   = require('./Topic');
const Subtopic                = require('./Subtopic');
const Question                = require('./Question');
const UniversityCourseVideo   = require('./UniversityCourseVideo');
const AssessmentSession       = require('./AssessmentSession');
const AssessmentLog           = require('./AssessmentLog');
const ResourceCompletion      = require('./ResourceCompletion');
const GeneratedCourse         = require('./GeneratedCourse');
const CourseModule            = require('./CourseModule');
const ModuleVideo             = require('./ModuleVideo');
const RoadmapSession          = require('./RoadmapSession');
const RoadmapPlan             = require('./RoadmapPlan');
const CourseProgress          = require('./CourseProgress');
const StudySession            = require('./StudySession');
const StudySessionParticipant = require('./StudySessionParticipant');
const StudyBuddyRequest       = require('./StudyBuddyRequest');
const ActivityLog             = require('./ActivityLog');
const Notification            = require('./Notification');
const LoginSession            = require('./LoginSession');   

// ─── Curriculum Hierarchy ───────────────────────────────────────────────────
Subject.hasMany(Topic, { foreignKey: 'subject_id', as: 'topics' });
Topic.belongsTo(Subject, { foreignKey: 'subject_id', as: 'subject' });

Topic.hasMany(Subtopic, { foreignKey: 'topic_id', as: 'subtopics' });
Subtopic.belongsTo(Topic, { foreignKey: 'topic_id', as: 'topic' });

Subtopic.hasMany(Question, { foreignKey: 'subtopic_id', as: 'questions' });
Question.belongsTo(Subtopic, { foreignKey: 'subtopic_id', as: 'subtopic' });

Subtopic.hasMany(UniversityCourseVideo, { foreignKey: 'subtopic_id', as: 'videos' });
UniversityCourseVideo.belongsTo(Subtopic, { foreignKey: 'subtopic_id', as: 'subtopic' });

// ─── Assessment Flow ────────────────────────────────────────────────────────
User.hasMany(AssessmentSession, { foreignKey: 'user_id', as: 'assessmentSessions' });
AssessmentSession.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

AssessmentSession.belongsTo(Subject, { foreignKey: 'subject_id', as: 'subject' });
AssessmentSession.belongsTo(Topic, { foreignKey: 'topic_id', as: 'topic' });
AssessmentSession.belongsTo(Subtopic, { foreignKey: 'subtopic_id', as: 'subtopic' });

AssessmentSession.hasMany(AssessmentLog, { foreignKey: 'assessment_session_id', as: 'logs' });
AssessmentLog.belongsTo(AssessmentSession, { foreignKey: 'assessment_session_id', as: 'session' });
AssessmentLog.belongsTo(Question, { foreignKey: 'question_id', as: 'question' });

// ─── Resource Completion ────────────────────────────────────────────────────
User.hasMany(ResourceCompletion, { foreignKey: 'user_id', as: 'completedResources' });
ResourceCompletion.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
ResourceCompletion.belongsTo(UniversityCourseVideo, { foreignKey: 'video_id', as: 'video' });

// ─── Generated Courses & Modules ────────────────────────────────────────────
User.hasMany(GeneratedCourse, { foreignKey: 'user_id', as: 'generatedCourses' });
GeneratedCourse.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
GeneratedCourse.belongsTo(AssessmentSession, { foreignKey: 'assessment_id', as: 'assessment' });

GeneratedCourse.hasMany(CourseModule, { foreignKey: 'course_id', as: 'modules' });
CourseModule.belongsTo(GeneratedCourse, { foreignKey: 'course_id', as: 'course' });
CourseModule.belongsTo(Subtopic, { foreignKey: 'subtopic_id', as: 'subtopic' });

CourseModule.hasMany(ModuleVideo, { foreignKey: 'module_id', as: 'moduleVideos' });
ModuleVideo.belongsTo(CourseModule, { foreignKey: 'module_id', as: 'module' });
ModuleVideo.belongsTo(UniversityCourseVideo, { foreignKey: 'video_id', as: 'video' });

// ─── Roadmap ────────────────────────────────────────────────────────────────
User.hasMany(RoadmapSession, { foreignKey: 'user_id', as: 'roadmapSessions' });
RoadmapSession.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
RoadmapSession.belongsTo(GeneratedCourse, { foreignKey: 'course_id', as: 'course' });

RoadmapSession.hasOne(RoadmapPlan, { foreignKey: 'roadmap_session_id', as: 'plan' });
RoadmapPlan.belongsTo(RoadmapSession, { foreignKey: 'roadmap_session_id', as: 'roadmapSession' });

ResourceCompletion.belongsTo(GeneratedCourse, { foreignKey: 'course_id', as: 'course' });
GeneratedCourse.hasMany(ResourceCompletion, { foreignKey: 'course_id', as: 'completions' });


// ─── Course Progress ─────────────────────────────────────────────────────────
User.hasMany(CourseProgress, { foreignKey: 'user_id', as: 'courseProgress' });
CourseProgress.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
CourseProgress.belongsTo(GeneratedCourse, { foreignKey: 'course_id', as: 'course' });

// ─── Collaborative Study Sessions ────────────────────────────────────────────
User.hasMany(StudySession, { foreignKey: 'created_by', as: 'hostedSessions' });
StudySession.belongsTo(User, { foreignKey: 'created_by', as: 'host' });

StudySession.hasMany(StudySessionParticipant, { foreignKey: 'session_id', as: 'participants' });
StudySessionParticipant.belongsTo(StudySession, { foreignKey: 'session_id', as: 'session' });
StudySessionParticipant.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// ─── Study Buddy Requests ────────────────────────────────────────────────────
User.hasMany(StudyBuddyRequest, { foreignKey: 'requester_id', as: 'sentBuddyRequests' });
User.hasMany(StudyBuddyRequest, { foreignKey: 'acceptor_id', as: 'receivedBuddyRequests' });
StudyBuddyRequest.belongsTo(User, { foreignKey: 'requester_id', as: 'requester' });
StudyBuddyRequest.belongsTo(User, { foreignKey: 'acceptor_id', as: 'acceptor' });

// ─── Activity Logs ───────────────────────────────────────────────────────────
User.hasMany(ActivityLog, { foreignKey: 'user_id', as: 'activityLogs' });
ActivityLog.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// ─── Notifications ────────────────────────────────────────────────────────────
User.hasMany(Notification, { foreignKey: 'user_id', as: 'notifications' });
Notification.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// ─── Login Sessions ─────────────────────────────────────────────────────────── 
User.hasMany(LoginSession, { foreignKey: 'user_id', as: 'loginSessions' });
LoginSession.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

module.exports = {
  sequelize,
  User,
  Subject,
  Topic,
  Subtopic,
  Question,
  UniversityCourseVideo,
  AssessmentSession,
  AssessmentLog,
  ResourceCompletion,
  GeneratedCourse,
  CourseModule,
  ModuleVideo,
  RoadmapSession,
  RoadmapPlan,
  CourseProgress,
  StudySession,
  StudySessionParticipant,
  StudyBuddyRequest,
  ActivityLog,
  Notification,
  LoginSession,
};
