const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const PackageHotel = sequelize.define('PackageHotel', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
  },
  package_id: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
  },
  hotel_id: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
  },
  nights: {
    type: DataTypes.INTEGER,
    defaultValue: 1,
  },
  check_in_date: {
    type: DataTypes.DATEONLY,
    allowNull: true,
  },
  check_out_date: {
    type: DataTypes.DATEONLY,
    allowNull: true,
  },
}, {
  tableName: 'package_hotels',
});

module.exports = PackageHotel;
