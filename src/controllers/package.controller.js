const packageService = require('../services/package.service');

exports.create = async (req, res, next) => {
  try {
    const pkg = await packageService.create(req.body, req.user.id);
    res.status(201).json({ success: true, message: 'Package created', data: pkg });
  } catch (error) {
    next(error);
  }
};

exports.getAll = async (req, res, next) => {
  try {
    const result = await packageService.getAll(req.query);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const pkg = await packageService.getById(req.params.id);
    res.json({ success: true, data: pkg });
  } catch (error) {
    next(error);
  }
};

exports.update = async (req, res, next) => {
  try {
    const pkg = await packageService.update(req.params.id, req.body);
    res.json({ success: true, message: 'Package updated', data: pkg });
  } catch (error) {
    next(error);
  }
};

exports.delete = async (req, res, next) => {
  try {
    await packageService.delete(req.params.id);
    res.json({ success: true, message: 'Package deleted' });
  } catch (error) {
    next(error);
  }
};
