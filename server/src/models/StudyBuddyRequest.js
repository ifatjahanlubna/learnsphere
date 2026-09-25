'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const StudyBuddyRequest = sequelize.define('StudyBuddyRequest', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  requester_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'users', key: 'id' },
    onDelete: 'CASCADE',
  },
  acceptor_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'users', key: 'id' },
    onDelete: 'CASCADE',
  },
  status: {
    type: DataTypes.ENUM('pending', 'active', 'declined'),
    allowNull: false,
    defaultValue: 'pending',
  },
}, {
  tableName: 'study_buddy_requests',
  underscored: true,
});

module.exports = StudyBuddyRequest;
