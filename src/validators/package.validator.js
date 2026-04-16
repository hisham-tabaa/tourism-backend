const Joi = require('joi');

const createPackageSchema = Joi.object({
  title_ar: Joi.string().max(300).required(),
  title_en: Joi.string().max(300).required(),
  description_ar: Joi.string().allow('', null),
  description_en: Joi.string().allow('', null),
  price: Joi.number().positive().required(),
  currency: Joi.string().valid('SYP', 'USD').default('SYP'),
  discount_price: Joi.number().positive().allow(null),
  duration_days: Joi.number().integer().min(1).required(),
  start_date: Joi.date().iso().allow(null),
  end_date: Joi.date().iso().allow(null),
  max_participants: Joi.number().integer().min(1).default(20),
  included_services_ar: Joi.string().allow('', null),
  included_services_en: Joi.string().allow('', null),
  status: Joi.string().valid('draft', 'published', 'cancelled', 'completed').default('draft'),
  is_featured: Joi.boolean().default(false),
  trip_ids: Joi.array().items(Joi.number().integer().positive()),
  hotel_ids: Joi.array().items(Joi.object({
    hotel_id: Joi.number().integer().positive().required(),
    nights: Joi.number().integer().min(1).default(1),
    check_in_date: Joi.date().iso().allow(null),
    check_out_date: Joi.date().iso().allow(null),
  })),
  transport_ids: Joi.array().items(Joi.object({
    transport_id: Joi.number().integer().positive().required(),
    route_ar: Joi.string().allow('', null),
    route_en: Joi.string().allow('', null),
  })),
});

const updatePackageSchema = createPackageSchema.fork(
  ['title_ar', 'title_en', 'price', 'duration_days'],
  (schema) => schema.optional()
);

module.exports = { createPackageSchema, updatePackageSchema };
