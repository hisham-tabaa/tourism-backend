const { Destination } = require('../models');
const ApiError = require('../utils/ApiError');

exports.create = async (req, res, next) => {
  try {
    const destination = await Destination.create(req.body);
    res.status(201).json({ success: true, message: 'Destination created', data: destination });
  } catch (error) {
    next(error);
  }
};

exports.getAll = async (req, res, next) => {
  try {
    const where = {};
    if (req.query.is_active !== undefined) where.is_active = req.query.is_active;
    const destinations = await Destination.findAll({ where, order: [['name_en', 'ASC']] });
    res.json({ success: true, data: destinations });
  } catch (error) {
    next(error);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const destination = await Destination.findByPk(req.params.id);
    if (!destination) throw ApiError.notFound('Destination not found');
    res.json({ success: true, data: destination });
  } catch (error) {
    next(error);
  }
};

exports.update = async (req, res, next) => {
  try {
    const destination = await Destination.findByPk(req.params.id);
    if (!destination) throw ApiError.notFound('Destination not found');
    await destination.update(req.body);
    res.json({ success: true, message: 'Destination updated', data: destination });
  } catch (error) {
    next(error);
  }
};

exports.delete = async (req, res, next) => {
  try {
    const destination = await Destination.findByPk(req.params.id);
    if (!destination) throw ApiError.notFound('Destination not found');
    await destination.destroy();
    res.json({ success: true, message: 'Destination deleted' });
  } catch (error) {
    next(error);
  }
};
