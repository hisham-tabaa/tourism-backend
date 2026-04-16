const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Booking = sequelize.define('Booking', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
  },
  booking_ref: {
    type: DataTypes.STRING(20),
    allowNull: false,
    unique: true,
  },
  user_id: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
  },
  bookable_type: {
    type: DataTypes.ENUM('trip', 'package'),
    allowNull: false,
  },
  bookable_id: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
  },
  participants: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 1,
  },
  unit_price: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
  },
  total_price: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
  },
  currency: {
    type: DataTypes.ENUM('SYP', 'USD'),
    defaultValue: 'SYP',
  },
  status: {
    type: DataTypes.ENUM('pending', 'confirmed', 'cancelled', 'completed', 'refunded'),
    defaultValue: 'pending',
  },
  payment_status: {
    type: DataTypes.ENUM('unpaid', 'pending', 'paid', 'failed', 'refunded'),
    defaultValue: 'unpaid',
  },
  cancellation_reason: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  cancelled_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  cancelled_by: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: true,
  },
  confirmed_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  notes: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  passenger_details: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '[{"name": "...", "phone": "...", "id_number": "..."}]',
  },
  version: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
}, {
  tableName: 'bookings',
  indexes: [
    { fields: ['user_id', 'status'] },
    { fields: ['bookable_type', 'bookable_id'] },
    { fields: ['status', 'created_at'] },
    { fields: ['payment_status'] },
  ],
});

module.exports = Booking;
