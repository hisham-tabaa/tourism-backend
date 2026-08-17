const fs = require('fs/promises');
const { Destination } = require('../models');
const ApiError = require('../utils/ApiError');
const { deleteUploadedImage } = require('../utils/helpers');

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
    const oldImage = destination.image;
    await destination.destroy();
    await deleteUploadedImage(oldImage, 'destinations');
    res.json({ success: true, message: 'Destination deleted' });
  } catch (error) {
    next(error);
  }
};

exports.uploadImage = async (req, res, next) => {
  try {
    if (!req.file) {
      throw ApiError.badRequest('No file uploaded. Send the image as form-data with field name "image"');
    }
    const destination = await Destination.findByPk(req.params.id);
    if (!destination) {
      // multer already wrote the file to disk — remove the orphan
      await fs.unlink(req.file.path).catch(() => {});
      throw ApiError.notFound('Destination not found');
    }
    await deleteUploadedImage(destination.image, 'destinations');
    const imageUrl = `/uploads/destinations/${req.file.filename}`;
    await destination.update({ image: imageUrl });
    req.body = { image: imageUrl }; // audit middleware records req.body as new_values
    res.json({ success: true, message: 'Destination image uploaded', data: destination });
  } catch (error) {
    next(error);
  }
};

exports.deleteImage = async (req, res, next) => {
  try {
    const destination = await Destination.findByPk(req.params.id);
    if (!destination) throw ApiError.notFound('Destination not found');
    if (!destination.image) throw ApiError.notFound('Destination has no image');
    await deleteUploadedImage(destination.image, 'destinations');
    await destination.update({ image: null });
    req.body = { image: null }; // audit middleware records req.body as new_values
    res.json({ success: true, message: 'Destination image deleted', data: destination });
  } catch (error) {
    next(error);
  }
};
