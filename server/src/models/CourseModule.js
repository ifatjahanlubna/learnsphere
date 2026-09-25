'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const CourseModule = sequelize.define('CourseModule', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  course_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'generated_courses', key: 'id' },
    onDelete: 'CASCADE',
  },
  subtopic_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'subtopics', key: 'id' },
    onDelete: 'RESTRICT',
  },
  emphasis_level: {
    type: DataTypes.ENUM('weak', 'moderate', 'strong'),
    allowNull: false,
    defaultValue: 'moderate',
  },
  module_order: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 1,
  },
}, {
  tableName: 'course_modules',
  underscored: true,
});

module.exports = CourseModule;
