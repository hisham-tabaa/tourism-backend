const Joi = require('joi');

const createTripSchema = Joi.object({
  title_ar: Joi.string().max(300).required(),
  title_en: Joi.string().max(300).required(),
  description_ar: Joi.string().allow('', null),
  description_en: Joi.string().allow('', null),
  short_description_ar: Joi.string().max(500).allow('', null),
  short_description_en: Joi.string().max(500).allow('', null),
  category_id: Joi.number().integer().positive().allow(null),
  destination_id: Joi.number().integer().positive().allow(null),
  price: Joi.number().positive().required(),
  currency: Joi.string().valid('SYP', 'USD').default('SYP'),
  discount_price: Joi.number().positive().allow(null),
  duration_days: Joi.number().integer().min(1).required(),
  max_participants: Joi.number().integer().min(1).default(20),
  start_date: Joi.date().iso().allow(null),
  end_date: Joi.date().iso().allow(null),
  departure_location_ar: Joi.string().max(300).allow('', null),
  departure_location_en: Joi.string().max(300).allow('', null),
  included_services_ar: Joi.string().allow('', null),
  included_services_en: Joi.string().allow('', null),
  excluded_services_ar: Joi.string().allow('', null),
  excluded_services_en: Joi.string().allow('', null),
  cancellation_policy_ar: Joi.string().allow('', null),
  cancellation_policy_en: Joi.string().allow('', null),
  status: Joi.string().valid('draft', 'published', 'cancelled', 'completed').default('draft'),
  is_featured: Joi.boolean().default(false),
  programs: Joi.array().items(Joi.object({
    day_number: Joi.number().integer().min(1).required(),
    title_ar: Joi.string().max(300).required(),
    title_en: Joi.string().max(300).required(),
    description_ar: Joi.string().allow('', null),
    description_en: Joi.string().allow('', null),
    meals_included: Joi.object({
      breakfast: Joi.boolean(),
      lunch: Joi.boolean(),
      dinner: Joi.boolean(),
    }),
  })),
});

const updateTripSchema = createTripSchema.fork(
  ['title_ar', 'title_en', 'price', 'duration_days'],
  (schema) => schema.optional()
);

const tripQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  search: Joi.string().allow('', null),
  category_id: Joi.number().integer().positive(),
  destination_id: Joi.number().integer().positive(),
  min_price: Joi.number().min(0),
  max_price: Joi.number().min(0),
  duration_min: Joi.number().integer().min(1),
  duration_max: Joi.number().integer().min(1),
  start_date: Joi.date().iso(),
  end_date: Joi.date().iso(),
  status: Joi.string().valid('draft', 'published', 'cancelled', 'completed'),
  is_featured: Joi.boolean(),
  sort_by: Joi.string().valid('price', 'created_at', 'start_date', 'average_rating', 'total_bookings').default('created_at'),
  sort_order: Joi.string().valid('ASC', 'DESC').default('DESC'),
  rating_min: Joi.number().min(0).max(5),
});

module.exports = { createTripSchema, updateTripSchema, tripQuerySchema };
