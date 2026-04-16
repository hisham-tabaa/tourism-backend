const { Transport } = require('../models');
const ApiError = require('../utils/ApiError');
const { paginate, buildPaginationResponse } = require('../utils/helpers');
const { Op } = require('sequelize');

exports.create = async (req, res, next) => {
  try {
    const transport = await Transport.create(req.body);
    res.status(201).json({ success: true, message: 'Transport created', data: transport });
  } catch (error) {
    next(error);
  }
};

exports.getAll = async (req, res, next) => {
  try {
    const { page, limit, offset } = paginate(req.query);
    const where = {};
    if (req.query.type) where.type = req.query.type;
    if (req.query.is_active !== undefined) where.is_active = req.query.is_active;
    if (req.query.search) {
      where[Op.or] = [
        { name_ar: { [Op.like]: `%${req.query.search}%` } },
        { name_en: { [Op.like]: `%${req.query.search}%` } },
      ];
    }

    const { count, rows } = await Transport.findAndCountAll({
      where,
      order: [['created_at', 'DESC']],
      limit,
      offset,
    });
    res.json({ success: true, ...buildPaginationResponse(rows, count, page, limit) });
  } catch (error) {
    next(error);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const transport = await Transport.findByPk(req.params.id);
    if (!transport) throw ApiError.notFound('Transport not found');
    res.json({ success: true, data: transport });
  } catch (error) {
    next(error);
  }
};

exports.update = async (req, res, next) => {
  try {
    const transport = await Transport.findByPk(req.params.id);
    if (!transport) throw ApiError.notFound('Transport not found');
    await transport.update(req.body);
    res.json({ success: true, message: 'Transport updated', data: transport });
  } catch (error) {
    next(error);
  }
};

exports.delete = async (req, res, next) => {
  try {
    const transport = await Transport.findByPk(req.params.id);
    if (!transport) throw ApiError.notFound('Transport not found');
    await transport.destroy();
    res.json({ success: true, message: 'Transport deleted' });
  } catch (error) {
    next(error);
  }
};
