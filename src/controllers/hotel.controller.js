const { Hotel, Destination } = require('../models');
const ApiError = require('../utils/ApiError');
const { paginate, buildPaginationResponse } = require('../utils/helpers');
const { Op } = require('sequelize');

exports.create = async (req, res, next) => {
  try {
    const hotel = await Hotel.create(req.body);
    res.status(201).json({ success: true, message: 'Hotel created', data: hotel });
  } catch (error) {
    next(error);
  }
};

exports.getAll = async (req, res, next) => {
  try {
    const { page, limit, offset } = paginate(req.query);
    const where = {};
    if (req.query.destination_id) where.destination_id = req.query.destination_id;
    if (req.query.stars) where.stars = req.query.stars;
    if (req.query.is_active !== undefined) where.is_active = req.query.is_active;
    if (req.query.search) {
      where[Op.or] = [
        { name_ar: { [Op.like]: `%${req.query.search}%` } },
        { name_en: { [Op.like]: `%${req.query.search}%` } },
      ];
    }

    const { count, rows } = await Hotel.findAndCountAll({
      where,
      include: [{ model: Destination, attributes: ['id', 'name_ar', 'name_en'] }],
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
    const hotel = await Hotel.findByPk(req.params.id, {
      include: [{ model: Destination, attributes: ['id', 'name_ar', 'name_en'] }],
    });
    if (!hotel) throw ApiError.notFound('Hotel not found');
    res.json({ success: true, data: hotel });
  } catch (error) {
    next(error);
  }
};

exports.update = async (req, res, next) => {
  try {
    const hotel = await Hotel.findByPk(req.params.id);
    if (!hotel) throw ApiError.notFound('Hotel not found');
    await hotel.update(req.body);
    res.json({ success: true, message: 'Hotel updated', data: hotel });
  } catch (error) {
    next(error);
  }
};

exports.delete = async (req, res, next) => {
  try {
    const hotel = await Hotel.findByPk(req.params.id);
    if (!hotel) throw ApiError.notFound('Hotel not found');
    await hotel.destroy();
    res.json({ success: true, message: 'Hotel deleted' });
  } catch (error) {
    next(error);
  }
};
