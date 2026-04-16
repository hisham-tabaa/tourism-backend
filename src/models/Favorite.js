const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Favorite = sequelize.define('Favorite', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
  },
  user_id: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
  },
  favorable_type: {
    type: DataTypes.ENUM('trip', 'package'),
    allowNull: false,
  },
  favorable_id: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
  },
}, {
  tableName: 'favorites',
  indexes: [
    { unique: true, fields: ['user_id', 'favorable_type', 'favorable_id'] },
  ],
});

module.exports = Favorite;
