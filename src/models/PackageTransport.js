const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const PackageTransport = sequelize.define('PackageTransport', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
  },
  package_id: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
  },
  transport_id: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
  },
  route_ar: {
    type: DataTypes.STRING(300),
    allowNull: true,
  },
  route_en: {
    type: DataTypes.STRING(300),
    allowNull: true,
  },
}, {
  tableName: 'package_transports',
});

module.exports = PackageTransport;
