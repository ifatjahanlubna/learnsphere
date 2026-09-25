'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Subtopic = sequelize.define('Subtopic', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  topic_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'topics', key: 'id' },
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
  sequence_no: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 1,
  },
}, {
  tableName: 'subtopics',
  underscored: true,
});

module.exports = Subtopic;
