const Joi = require('joi');

const createReviewSchema = Joi.object({
  reviewable_type: Joi.string().valid('trip', 'package').required(),
  reviewable_id: Joi.number().integer().positive().required(),
  booking_id: Joi.number().integer().positive().allow(null),
  rating: Joi.number().integer().min(1).max(5).required(),
  comment: Joi.string().max(2000).allow('', null),
});

const updateReviewStatusSchema = Joi.object({
  status: Joi.string().valid('approved', 'rejected').required(),
  admin_reply: Joi.string().max(2000).allow('', null),
});

module.exports = { createReviewSchema, updateReviewStatusSchema };
