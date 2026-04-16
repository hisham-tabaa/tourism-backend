const reviewService = require('../services/review.service');

exports.create = async (req, res, next) => {
  try {
    const review = await reviewService.create(req.body, req.user.id);
    res.status(201).json({ success: true, message: 'Review submitted', data: review });
  } catch (error) {
    next(error);
  }
};

exports.getByEntity = async (req, res, next) => {
  try {
    const result = await reviewService.getByEntity(req.params.type, req.params.entityId, req.query);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

exports.getAllAdmin = async (req, res, next) => {
  try {
    const result = await reviewService.getAllAdmin(req.query);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

exports.updateStatus = async (req, res, next) => {
  try {
    const review = await reviewService.updateStatus(req.params.id, req.body);
    res.json({ success: true, message: 'Review status updated', data: review });
  } catch (error) {
    next(error);
  }
};

exports.delete = async (req, res, next) => {
  try {
    await reviewService.delete(req.params.id);
    res.json({ success: true, message: 'Review deleted' });
  } catch (error) {
    next(error);
  }
};
