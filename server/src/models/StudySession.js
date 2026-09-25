'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const StudySession = sequelize.define('StudySession', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  created_by: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'users', key: 'id' },
    onDelete: 'CASCADE',
  },
  status: {
    type: DataTypes.ENUM('active', 'ended'),
    allowNull: false,
    defaultValue: 'active',
  },
  start_time: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
  end_time: {
    type: DataTypes.DATE,
    allowNull: true,
  },
}, {
  tableName: 'study_sessions',
  underscored: true,
});

module.exports = StudySession;
