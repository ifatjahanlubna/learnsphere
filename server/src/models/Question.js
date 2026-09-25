'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Question = sequelize.define('Question', {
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
  question_text: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  // JSON array of option objects: [{ key: 'A', text: '...' }, ...]
  options: {
    type: DataTypes.JSONB,
    allowNull: false,
  },
  difficulty: {
    type: DataTypes.ENUM('beginner', 'intermediate', 'advanced'),
    allowNull: false,
  },
  correct_answer: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  explanation: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
}, {
  tableName: 'questions',
  underscored: true,
});

module.exports = Question;
