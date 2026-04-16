const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Transport = sequelize.define('Transport', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
  },
  type: {
    type: DataTypes.ENUM('bus', 'minibus', 'car', 'airplane', 'boat', 'train'),
    allowNull: false,
  },
  name_ar: {
    type: DataTypes.STRING(200),
    allowNull: false,
  },
  name_en: {
    type: DataTypes.STRING(200),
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
  capacity: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  price_per_trip: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: true,
  },
  currency: {
    type: DataTypes.ENUM('SYP', 'USD'),
    defaultValue: 'SYP',
  },
  company_name: {
    type: DataTypes.STRING(200),
    allowNull: true,
  },
  contact_phone: {
    type: DataTypes.STRING(20),
    allowNull: true,
  },
  is_active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
}, {
  tableName: 'transports',
});

module.exports = Transport;
