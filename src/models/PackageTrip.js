const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const PackageTrip = sequelize.define('PackageTrip', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
  },
  package_id: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
  },
  trip_id: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
  },
  sort_order: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
}, {
  tableName: 'package_trips',
});

module.exports = PackageTrip;
