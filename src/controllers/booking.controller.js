const bookingService = require('../services/booking.service');

exports.create = async (req, res, next) => {
  try {
    const booking = await bookingService.create(req.body, req.user.id);
    res.status(201).json({ success: true, message: 'Booking created', data: booking });
  } catch (error) {
    next(error);
  }
};

exports.getAll = async (req, res, next) => {
  try {
    const result = await bookingService.getAll(req.query, null, true);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

exports.getMyBookings = async (req, res, next) => {
  try {
    const result = await bookingService.getMyBookings(req.user.id, req.query);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const userId = req.user.role === 'customer' ? req.user.id : null;
    const booking = await bookingService.getById(req.params.id, userId);
    res.json({ success: true, data: booking });
  } catch (error) {
    next(error);
  }
};

exports.updateStatus = async (req, res, next) => {
  try {
    const booking = await bookingService.updateStatus(req.params.id, req.body, req.user.id);
    res.json({ success: true, message: 'Booking status updated', data: booking });
  } catch (error) {
    next(error);
  }
};
