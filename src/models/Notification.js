const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Notification = sequelize.define('Notification', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
  },
  user_id: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
  },
  type: {
    type: DataTypes.ENUM(
      'booking_confirmed', 'booking_cancelled', 'payment_success',
      'payment_failed', 'new_offer', 'review_approved', 'review_rejected',
      'refund_processed', 'trip_reminder', 'system'
    ),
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
  message_ar: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  message_en: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  data: {
    type: DataTypes.JSON,
    allowNull: true,
  },
  is_read: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  read_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },
}, {
  tableName: 'notifications',
  indexes: [
    { fields: ['user_id', 'is_read'] },
    { fields: ['created_at'] },
  ],
});

module.exports = Notification;
