'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const LoginSession = sequelize.define('LoginSession', {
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
  ip_address: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  user_agent: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  login_at: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
  logout_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  status: {
    type: DataTypes.ENUM('active', 'expired', 'logged_out'),
    allowNull: false,
    defaultValue: 'active',
  },
}, {
  tableName: 'login_sessions',
  underscored: true,
  updatedAt: false,
});

module.exports = LoginSession;