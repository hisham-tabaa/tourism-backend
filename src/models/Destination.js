const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Destination = sequelize.define('Destination', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
  },
  name_ar: {
    type: DataTypes.STRING(200),
    allowNull: false,
  },
  name_en: {
    type: DataTypes.STRING(200),
    allowNull: false,
  },
  country_ar: {
    type: DataTypes.STRING(100),
    allowNull: true,
  },
  country_en: {
    type: DataTypes.STRING(100),
    allowNull: true,
  },
  country_code: {
    type: DataTypes.STRING(3),
    allowNull: true,
  },
  image: {
    type: DataTypes.STRING(500),
    allowNull: true,
  },
  is_active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
}, {
  tableName: 'destinations',
});

module.exports = Destination;
