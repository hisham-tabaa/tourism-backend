const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const TripImage = sequelize.define('TripImage', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
  },
  trip_id: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
  },
  image_url: {
    type: DataTypes.STRING(500),
    allowNull: false,
  },
  alt_text_ar: {
    type: DataTypes.STRING(300),
    allowNull: true,
  },
  alt_text_en: {
    type: DataTypes.STRING(300),
    allowNull: true,
  },
  is_primary: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  sort_order: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
}, {
  tableName: 'trip_images',
});

module.exports = TripImage;
