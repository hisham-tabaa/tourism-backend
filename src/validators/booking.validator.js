const Joi = require('joi');

const createBookingSchema = Joi.object({
  bookable_type: Joi.string().valid('trip', 'package').required(),
  bookable_id: Joi.number().integer().positive().required(),
  participants: Joi.number().integer().min(1).required(),
  notes: Joi.string().allow('', null),
  passenger_details: Joi.array().items(Joi.object({
    name: Joi.string().required(),
    phone: Joi.string().allow('', null),
    id_number: Joi.string().allow('', null),
  })),
});

const updateBookingStatusSchema = Joi.object({
  status: Joi.string().valid('confirmed', 'cancelled', 'completed').required(),
  cancellation_reason: Joi.string().when('status', {
    is: 'cancelled',
    then: Joi.required(),
    otherwise: Joi.forbidden(),
  }),
});

const bookingQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  status: Joi.string().valid('pending', 'confirmed', 'cancelled', 'completed', 'refunded'),
  payment_status: Joi.string().valid('unpaid', 'pending', 'paid', 'failed', 'refunded'),
  bookable_type: Joi.string().valid('trip', 'package'),
  user_id: Joi.number().integer().positive(),
  from_date: Joi.date().iso(),
  to_date: Joi.date().iso(),
  sort_by: Joi.string().valid('created_at', 'total_price', 'status').default('created_at'),
  sort_order: Joi.string().valid('ASC', 'DESC').default('DESC'),
});

module.exports = { createBookingSchema, updateBookingStatusSchema, bookingQuerySchema };
