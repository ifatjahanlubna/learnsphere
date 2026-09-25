'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const RoadmapPlan = sequelize.define('RoadmapPlan', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  roadmap_session_id: {
    type: DataTypes.UUID,
    allowNull: false,
    unique: true,
    references: { model: 'roadmap_sessions', key: 'id' },
    onDelete: 'CASCADE',
  },
  // day-keyed map: { "1": ["video_id_1", "video_id_2"], "2": [...], ... }
  distribution_plan: {
    type: DataTypes.JSONB,
    allowNull: false,
  },
  total_resources: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  resources_per_day: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
}, {
  tableName: 'roadmap_plans',
  underscored: true,
  timestamps: false,
});

module.exports = RoadmapPlan;
