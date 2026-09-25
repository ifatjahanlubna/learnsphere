'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const AssessmentSession = sequelize.define('AssessmentSession', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  user_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'users', key: 'id' },
    onDelete: 'CASCADE',
  },
  subject_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'subjects', key: 'id' },
    onDelete: 'RESTRICT',
  },
  topic_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'topics', key: 'id' },
    onDelete: 'RESTRICT',
  },
  subtopic_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'subtopics', key: 'id' },
    onDelete: 'RESTRICT',
  },
  difficulty: {
    type: DataTypes.ENUM('beginner', 'intermediate', 'advanced'),
    allowNull: false,
  },
  score: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: true,
  },
  status: {
    type: DataTypes.ENUM('in_progress', 'completed', 'aborted'),
    allowNull: false,
    defaultValue: 'in_progress',
  },
  ai_analysis: {
    type: DataTypes.JSONB,
    allowNull: true,
  },
}, {
  tableName: 'assessment_sessions',
  underscored: true,
});

module.exports = AssessmentSession;
