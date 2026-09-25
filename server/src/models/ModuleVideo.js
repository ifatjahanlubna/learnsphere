'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const ModuleVideo = sequelize.define('ModuleVideo', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  module_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'course_modules', key: 'id' },
    onDelete: 'CASCADE',
  },
  video_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'university_course_videos', key: 'id' },
    onDelete: 'RESTRICT',
  },
  video_order: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 1,
  },
}, {
  tableName: 'module_videos',
  underscored: true,
  timestamps: false,
});

module.exports = ModuleVideo;
