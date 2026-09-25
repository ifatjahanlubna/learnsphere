'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const AssessmentLog = sequelize.define('AssessmentLog', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  assessment_session_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'assessment_sessions', key: 'id' },
    onDelete: 'CASCADE',
  },
  question_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'questions', key: 'id' },
    onDelete: 'RESTRICT',
  },
  selected_answer: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  is_correct: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
}, {
  tableName: 'assessment_logs',
  underscored: true,
  timestamps: false,
});

module.exports = AssessmentLog;
