'use strict';

const { Subject, Topic, Subtopic, UniversityCourseVideo } = require('../models');
const { Op } = require('sequelize');

/**
 * Get list of all subjects
 */
const getSubjects = async (req, res, next) => {
  try {
    const subjects = await Subject.findAll({ order: [['name', 'ASC']] });
    res.json(subjects);
  } catch (err) {
    next(err);
  }
};

/**
 * Get topics belonging to a subject
 */
const getSubjectTopics = async (req, res, next) => {
  try {
    const { id } = req.params;
    const topics = await Topic.findAll({
      where: { subject_id: id },
      order: [['name', 'ASC']],
    });
    res.json(topics);
  } catch (err) {
    next(err);
  }
};

/**
 * Get subtopics belonging to a topic
 */
const getTopicSubtopics = async (req, res, next) => {
  try {
    const { id } = req.params;
    const subtopics = await Subtopic.findAll({
      where: { topic_id: id },
      order: [['sequence_no', 'ASC']],
    });
    res.json(subtopics);
  } catch (err) {
    next(err);
  }
};

/**
 * Get videos belonging to a subtopic
 */
const getSubtopicVideos = async (req, res, next) => {
  try {
    const { id } = req.params;
    const videos = await UniversityCourseVideo.findAll({
      where: { subtopic_id: id },
      order: [['created_at', 'ASC']],
    });
    res.json(videos);
  } catch (err) {
    next(err);
  }
};

/**
 * Search subtopics and return search suggestions
 */
const searchTopics = async (req, res, next) => {
  try {
    const { q } = req.query;

    const subtopics = await Subtopic.findAll({
      where: q ? { name: { [Op.iLike]: `%${q}%` } } : {},
      limit: q ? 10 : 5,
      include: [{
        model: Topic,
        as: 'topic',
        attributes: ['id', 'name'],
        include: [{
          model: Subject,
          as: 'subject',
          attributes: ['id', 'name'],
        }],
      }],
    });

    const results = subtopics.map((s) => ({
      id: s.id,
      name: s.name,
      description: s.description,
      topic_id: s.topic?.id,
      topic_name: s.topic?.name,
      subject_id: s.topic?.subject?.id,
      subject_name: s.topic?.subject?.name,
    }));

    res.json(results);
  } catch (err) {
    next(err);
  }
};

/**
 * Get trending/popular subtopics based on assessment activity
 */
const getTrendingSubtopics = async (req, res, next) => {
  try {
    const { AssessmentSession, Subtopic } = require('../models');
    const { Op } = require('sequelize');
    
    // Find subtopics with most completed assessments
    const trending = await AssessmentSession.findAll({
      attributes: [
        'subtopic_id',
        [require('sequelize').fn('COUNT', require('sequelize').col('subtopic_id')), 'count']
      ],
      where: { status: 'completed' },
      group: ['subtopic_id'],
      order: [[require('sequelize').literal('count'), 'DESC']],
      limit: 5,
      include: [
        {
          model: Subtopic,
          as: 'subtopic',
          attributes: ['id', 'name', 'topic_id'],
          include: [
            {
              model: require('../models').Topic,
              as: 'topic',
              attributes: ['id', 'name', 'subject_id'],
              include: [
                {
                  model: require('../models').Subject,
                  as: 'subject',
                  attributes: ['id', 'name']
                }
              ]
            }
          ]
        }
      ]
    });

    // Format the response
    const result = trending.map(item => {
      const subtopic = item.subtopic;
      return {
        id: subtopic.id,
        name: subtopic.name,
        topic_id: subtopic.topic_id,
        topic_name: subtopic.topic?.name || '',
        subject_id: subtopic.topic?.subject_id || '',
        subject_name: subtopic.topic?.subject?.name || '',
        assessment_count: parseInt(item.dataValues.count, 10)
      };
    });

    res.json(result);
  } catch (err) {
    console.error('Error fetching trending subtopics:', err);
    // Return empty array on error (fallback to empty suggestions)
    res.json([]);
  }
};

module.exports = {
  getSubjects,
  getSubjectTopics,
  getTopicSubtopics,
  getSubtopicVideos,
  searchTopics,
  getTrendingSubtopics,
};
