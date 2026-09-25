'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const ActivityLog = sequelize.define('ActivityLog', {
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
  activity_type: {
    type: DataTypes.STRING,
    allowNull: false,
    // e.g. 'assessment_completed', 'attention_session', 'roadmap_generated', 'study_session_joined'
  },
  duration_minutes: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  metadata_json: {
    type: DataTypes.JSONB,
    allowNull: true,
  },
}, {
  tableName: 'activity_logs',
  underscored: true,
  updatedAt: false,
});

module.exports = ActivityLog;
