'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const ResourceCompletion = sequelize.define('ResourceCompletion', {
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
  video_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'university_course_videos', key: 'id' },
    onDelete: 'CASCADE',
  },
  course_id: {  
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'generated_courses', key: 'id' },
    onDelete: 'CASCADE',
  },
  completed_at: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
}, {
  tableName: 'resource_completion',
  underscored: true,
  timestamps: false,
});

module.exports = ResourceCompletion;
