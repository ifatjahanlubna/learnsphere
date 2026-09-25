'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const RoadmapSession = sequelize.define('RoadmapSession', {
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
    onDelete: 'RESTRICT',
  },
  timeframe_days: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  status: {
    type: DataTypes.ENUM('active', 'completed', 'paused'),
    allowNull: false,
    defaultValue: 'active',
  },
}, {
  tableName: 'roadmap_sessions',
  underscored: true,
});

module.exports = RoadmapSession;
