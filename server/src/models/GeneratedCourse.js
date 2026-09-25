'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const GeneratedCourse = sequelize.define('GeneratedCourse', {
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
  assessment_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'assessment_sessions', key: 'id' },
    onDelete: 'RESTRICT',
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false,
  },
}, {
  tableName: 'generated_courses',
  underscored: true,
});

module.exports = GeneratedCourse;
