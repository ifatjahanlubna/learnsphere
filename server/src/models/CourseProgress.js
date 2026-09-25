'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const CourseProgress = sequelize.define('CourseProgress', {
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
  course_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'generated_courses', key: 'id' },
    onDelete: 'CASCADE',
  },
  progress_percentage: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
    validate: { min: 0, max: 100 },
  },
  last_accessed: {
    type: DataTypes.DATE,
    allowNull: true,
  },
}, {
  tableName: 'course_progress',
  underscored: true,
});

module.exports = CourseProgress;
