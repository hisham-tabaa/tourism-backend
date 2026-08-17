const fs = require('fs/promises');
const { Hotel, Destination } = require('../models');
const ApiError = require('../utils/ApiError');
const { paginate, buildPaginationResponse, deleteUploadedImage } = require('../utils/helpers');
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
    const oldImage = hotel.image;
    await hotel.destroy();
    await deleteUploadedImage(oldImage, 'hotels');
    res.json({ success: true, message: 'Hotel deleted' });
  } catch (error) {
    next(error);
  }
};

exports.uploadImage = async (req, res, next) => {
  try {
    if (!req.file) {
      throw ApiError.badRequest('No file uploaded. Send the image as form-data with field name "image"');
    }
    const hotel = await Hotel.findByPk(req.params.id);
    if (!hotel) {
      // multer already wrote the file to disk — remove the orphan
      await fs.unlink(req.file.path).catch(() => {});
      throw ApiError.notFound('Hotel not found');
    }
    await deleteUploadedImage(hotel.image, 'hotels');
    const imageUrl = `/uploads/hotels/${req.file.filename}`;
    await hotel.update({ image: imageUrl });
    req.body = { image: imageUrl }; // audit middleware records req.body as new_values
    res.json({ success: true, message: 'Hotel image uploaded', data: hotel });
  } catch (error) {
    next(error);
  }
};

exports.deleteImage = async (req, res, next) => {
  try {
    const hotel = await Hotel.findByPk(req.params.id);
    if (!hotel) throw ApiError.notFound('Hotel not found');
    if (!hotel.image) throw ApiError.notFound('Hotel has no image');
    await deleteUploadedImage(hotel.image, 'hotels');
    await hotel.update({ image: null });
    req.body = { image: null }; // audit middleware records req.body as new_values
    res.json({ success: true, message: 'Hotel image deleted', data: hotel });
  } catch (error) {
    next(error);
  }
};
