const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const TripProgram = sequelize.define('TripProgram', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
  },
  trip_id: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
  },
  day_number: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  title_ar: {
    type: DataTypes.STRING(300),
    allowNull: false,
  },
  title_en: {
    type: DataTypes.STRING(300),
    allowNull: false,
  },
  description_ar: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  description_en: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  meals_included: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '{"breakfast": true, "lunch": false, "dinner": true}',
  },
}, {
  tableName: 'trip_programs',
});

module.exports = TripProgram;
