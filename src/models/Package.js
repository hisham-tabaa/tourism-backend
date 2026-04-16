const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Package = sequelize.define('Package', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
  },
  title_ar: {
    type: DataTypes.STRING(300),
    allowNull: false,
  },
  title_en: {
    type: DataTypes.STRING(300),
    allowNull: false,
  },
  slug: {
    type: DataTypes.STRING(350),
    allowNull: false,
    unique: true,
  },
  description_ar: {
    type: DataTypes.TEXT('long'),
    allowNull: true,
  },
  description_en: {
    type: DataTypes.TEXT('long'),
    allowNull: true,
  },
  price: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
  },
  currency: {
    type: DataTypes.ENUM('SYP', 'USD'),
    defaultValue: 'SYP',
  },
  discount_price: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: true,
  },
  duration_days: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  start_date: {
    type: DataTypes.DATEONLY,
    allowNull: true,
  },
  end_date: {
    type: DataTypes.DATEONLY,
    allowNull: true,
  },
  max_participants: {
    type: DataTypes.INTEGER,
    defaultValue: 20,
  },
  current_participants: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  image: {
    type: DataTypes.STRING(500),
    allowNull: true,
  },
  included_services_ar: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  included_services_en: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  status: {
    type: DataTypes.ENUM('draft', 'published', 'cancelled', 'completed'),
    defaultValue: 'draft',
  },
  is_featured: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  average_rating: {
    type: DataTypes.DECIMAL(3, 2),
    defaultValue: 0,
  },
  total_reviews: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  version: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  created_by: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: true,
  },
}, {
  tableName: 'packages',
  indexes: [
    { fields: ['status'] },
    { fields: ['is_featured'] },
  ],
});

module.exports = Package;
