const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Review = sequelize.define('Review', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
  },
  user_id: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
  },
  reviewable_type: {
    type: DataTypes.ENUM('trip', 'package'),
    allowNull: false,
  },
  reviewable_id: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
  },
  booking_id: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: true,
  },
  rating: {
    type: DataTypes.INTEGER,
    allowNull: false,
    validate: { min: 1, max: 5 },
  },
  comment: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  status: {
    type: DataTypes.ENUM('pending', 'approved', 'rejected'),
    defaultValue: 'pending',
  },
  admin_reply: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  replied_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },
}, {
  tableName: 'reviews',
  indexes: [
    { fields: ['reviewable_type', 'reviewable_id'] },
    { fields: ['user_id'] },
    { fields: ['status'] },
  ],
});

module.exports = Review;
