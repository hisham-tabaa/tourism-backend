const logger = require('../utils/logger');
const ApiError = require('../utils/ApiError');

const errorHandler = (err, req, res, _next) => {
  let error = err;

  if (!(error instanceof ApiError)) {
    const statusCode = error.statusCode || 500;
    const message = error.message || 'Internal Server Error';
    error = new ApiError(statusCode, message);
    error.stack = err.stack;
  }

  // Multer upload errors (wrong field name, file too large, ...) — client mistakes, not server faults
  if (err.name === 'MulterError') {
    error = ApiError.badRequest(err.field ? `${err.message}: ${err.field}` : err.message);
  }

  // Sequelize errors
  if (err.name === 'SequelizeValidationError') {
    const errors = err.errors.map((e) => ({ field: e.path, message: e.message }));
    error = ApiError.badRequest('Validation error', errors);
  }
  if (err.name === 'SequelizeUniqueConstraintError') {
    const field = err.errors?.[0]?.path || 'field';
    error = ApiError.conflict(`${field} already exists`);
  }
  if (err.name === 'SequelizeForeignKeyConstraintError') {
    error = ApiError.badRequest('Referenced resource does not exist');
  }

  if (error.statusCode >= 500) {
    logger.error({
      message: error.message,
      stack: error.stack,
      url: req.originalUrl,
      method: req.method,
      ip: req.ip,
    });
  }

  res.status(error.statusCode).json({
    success: false,
    message: error.message,
    ...(error.code && { code: error.code }),
    errors: error.errors.length > 0 ? error.errors : undefined,
    ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
  });
};

module.exports = errorHandler;
