const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Payment = sequelize.define('Payment', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
  },
  booking_id: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
  },
  user_id: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
  },
  transaction_ref: {
    type: DataTypes.STRING(20),
    allowNull: false,
    unique: true,
  },
  idempotency_key: {
    type: DataTypes.STRING(64),
    allowNull: false,
    unique: true,
  },
  amount: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
  },
  currency: {
    type: DataTypes.ENUM('SYP', 'USD'),
    defaultValue: 'SYP',
  },
  payment_method: {
    type: DataTypes.ENUM('samapay', 'cash', 'bank_transfer'),
    defaultValue: 'samapay',
  },
  status: {
    type: DataTypes.ENUM('initiated', 'pending', 'success', 'failed', 'refunded', 'timeout'),
    defaultValue: 'initiated',
  },
  samapay_transaction_id: {
    type: DataTypes.STRING(50),
    allowNull: true,
  },
  samapay_status: {
    type: DataTypes.STRING(10),
    allowNull: true,
  },
  callback_received_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  callback_ip: {
    type: DataTypes.STRING(50),
    allowNull: true,
  },
  callback_raw: {
    type: DataTypes.JSON,
    allowNull: true,
  },
  refund_amount: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: true,
  },
  refund_reason: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  refunded_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  refunded_by: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: true,
  },
  error_message: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  metadata: {
    type: DataTypes.JSON,
    allowNull: true,
  },
}, {
  tableName: 'payments',
  indexes: [
    { fields: ['booking_id'] },
    { fields: ['user_id'] },
    { fields: ['status'] },
    { unique: true, fields: ['transaction_ref'] },
    { unique: true, fields: ['idempotency_key'] },
  ],
});

module.exports = Payment;
