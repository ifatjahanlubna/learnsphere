'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const UniversityCourseVideo = sequelize.define('UniversityCourseVideo', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  subtopic_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'subtopics', key: 'id' },
    onDelete: 'RESTRICT',
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  provider: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'youtube',
  },
  internal_video_url: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  difficulty: {
    type: DataTypes.ENUM('beginner', 'intermediate', 'advanced'),
    allowNull: false,
  },
  duration_minutes: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
}, {
  tableName: 'university_course_videos',
  underscored: true,
});

module.exports = UniversityCourseVideo;
