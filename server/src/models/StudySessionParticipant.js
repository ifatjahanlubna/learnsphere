'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const StudySessionParticipant = sequelize.define('StudySessionParticipant', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  session_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'study_sessions', key: 'id' },
    onDelete: 'CASCADE',
  },
  user_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'users', key: 'id' },
    onDelete: 'CASCADE',
  },
  joined_at: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
}, {
  tableName: 'study_session_participants',
  underscored: true,
  timestamps: false,
});

module.exports = StudySessionParticipant;
