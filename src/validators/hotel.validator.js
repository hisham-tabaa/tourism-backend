const Joi = require('joi');

const createHotelSchema = Joi.object({
  name_ar: Joi.string().max(300).required(),
  name_en: Joi.string().max(300).required(),
  description_ar: Joi.string().allow('', null),
  description_en: Joi.string().allow('', null),
  destination_id: Joi.number().integer().positive().allow(null),
  address_ar: Joi.string().max(500).allow('', null),
  address_en: Joi.string().max(500).allow('', null),
  stars: Joi.number().integer().min(1).max(5).allow(null),
  price_per_night: Joi.number().positive().allow(null),
  currency: Joi.string().valid('SYP', 'USD').default('SYP'),
  amenities: Joi.array().items(Joi.string()),
  contact_phone: Joi.string().max(20).allow('', null),
  contact_email: Joi.string().email().allow('', null),
  total_rooms: Joi.number().integer().min(0).default(0),
  available_rooms: Joi.number().integer().min(0).default(0),
  is_active: Joi.boolean().default(true),
});

const updateHotelSchema = createHotelSchema.fork(
  ['name_ar', 'name_en'],
  (schema) => schema.optional()
);

module.exports = { createHotelSchema, updateHotelSchema };
