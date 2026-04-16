const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Hotel = sequelize.define('Hotel', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
  },
  name_ar: {
    type: DataTypes.STRING(300),
    allowNull: false,
  },
  name_en: {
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
  destination_id: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: true,
  },
  address_ar: {
    type: DataTypes.STRING(500),
    allowNull: true,
  },
  address_en: {
    type: DataTypes.STRING(500),
    allowNull: true,
  },
  stars: {
    type: DataTypes.INTEGER,
    allowNull: true,
    validate: { min: 1, max: 5 },
  },
  price_per_night: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: true,
  },
  currency: {
    type: DataTypes.ENUM('SYP', 'USD'),
    defaultValue: 'SYP',
  },
  amenities: {
    type: DataTypes.JSON,
    allowNull: true,
  },
  contact_phone: {
    type: DataTypes.STRING(20),
    allowNull: true,
  },
  contact_email: {
    type: DataTypes.STRING(255),
    allowNull: true,
  },
  image: {
    type: DataTypes.STRING(500),
    allowNull: true,
  },
  total_rooms: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  available_rooms: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  is_active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
}, {
  tableName: 'hotels',
});

module.exports = Hotel;
