const { Category } = require('../models');
const ApiError = require('../utils/ApiError');

exports.create = async (req, res, next) => {
  try {
    const category = await Category.create(req.body);
    res.status(201).json({ success: true, message: 'Category created', data: category });
  } catch (error) {
    next(error);
  }
};

exports.getAll = async (req, res, next) => {
  try {
    const where = {};
    if (req.query.is_active !== undefined) where.is_active = req.query.is_active;
    const categories = await Category.findAll({ where, order: [['sort_order', 'ASC'], ['name_en', 'ASC']] });
    res.json({ success: true, data: categories });
  } catch (error) {
    next(error);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const category = await Category.findByPk(req.params.id);
    if (!category) throw ApiError.notFound('Category not found');
    res.json({ success: true, data: category });
  } catch (error) {
    next(error);
  }
};

exports.update = async (req, res, next) => {
  try {
    const category = await Category.findByPk(req.params.id);
    if (!category) throw ApiError.notFound('Category not found');
    await category.update(req.body);
    res.json({ success: true, message: 'Category updated', data: category });
  } catch (error) {
    next(error);
  }
};

exports.delete = async (req, res, next) => {
  try {
    const category = await Category.findByPk(req.params.id);
    if (!category) throw ApiError.notFound('Category not found');
    await category.destroy();
    res.json({ success: true, message: 'Category deleted' });
  } catch (error) {
    next(error);
  }
};
