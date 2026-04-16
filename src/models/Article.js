const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Article = sequelize.define('Article', {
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
  content_ar: {
    type: DataTypes.TEXT('long'),
    allowNull: true,
  },
  content_en: {
    type: DataTypes.TEXT('long'),
    allowNull: true,
  },
  excerpt_ar: {
    type: DataTypes.STRING(500),
    allowNull: true,
  },
  excerpt_en: {
    type: DataTypes.STRING(500),
    allowNull: true,
  },
  image: {
    type: DataTypes.STRING(500),
    allowNull: true,
  },
  status: {
    type: DataTypes.ENUM('draft', 'published'),
    defaultValue: 'draft',
  },
  published_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  created_by: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: true,
  },
  views: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
}, {
  tableName: 'articles',
  indexes: [
    { fields: ['status'] },
  ],
});

module.exports = Article;
