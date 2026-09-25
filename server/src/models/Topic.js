'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Topic = sequelize.define('Topic', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  subject_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'subjects', key: 'id' },
    onDelete: 'RESTRICT',
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
}, {
  tableName: 'topics',
  underscored: true,
});

module.exports = Topic;
