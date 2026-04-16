const tripService = require('../services/trip.service');

exports.create = async (req, res, next) => {
  try {
    const trip = await tripService.create(req.body, req.user.id);
    res.status(201).json({ success: true, message: 'Trip created', data: trip });
  } catch (error) {
    next(error);
  }
};

exports.getAll = async (req, res, next) => {
  try {
    const result = await tripService.getAll(req.query);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const trip = await tripService.getById(req.params.id);
    res.json({ success: true, data: trip });
  } catch (error) {
    next(error);
  }
};

exports.getBySlug = async (req, res, next) => {
  try {
    const trip = await tripService.getBySlug(req.params.slug);
    res.json({ success: true, data: trip });
  } catch (error) {
    next(error);
  }
};

exports.update = async (req, res, next) => {
  try {
    const trip = await tripService.update(req.params.id, req.body);
    res.json({ success: true, message: 'Trip updated', data: trip });
  } catch (error) {
    next(error);
  }
};

exports.delete = async (req, res, next) => {
  try {
    await tripService.delete(req.params.id);
    res.json({ success: true, message: 'Trip deleted' });
  } catch (error) {
    next(error);
  }
};

exports.uploadImages = async (req, res, next) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ success: false, message: 'No files uploaded' });
    }
    const images = await tripService.addImages(req.params.id, req.files);
    res.status(201).json({ success: true, message: 'Images uploaded', data: images });
  } catch (error) {
    next(error);
  }
};

exports.deleteImage = async (req, res, next) => {
  try {
    await tripService.deleteImage(req.params.id, req.params.imageId);
    res.json({ success: true, message: 'Image deleted' });
  } catch (error) {
    next(error);
  }
};

exports.getFeatured = async (req, res, next) => {
  try {
    const trips = await tripService.getFeatured(parseInt(req.query.limit) || 6);
    res.json({ success: true, data: trips });
  } catch (error) {
    next(error);
  }
};
