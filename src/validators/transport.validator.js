const Joi = require('joi');

const createTransportSchema = Joi.object({
  type: Joi.string().valid('bus', 'minibus', 'car', 'airplane', 'boat', 'train').required(),
  name_ar: Joi.string().max(200).required(),
  name_en: Joi.string().max(200).required(),
  description_ar: Joi.string().allow('', null),
  description_en: Joi.string().allow('', null),
  capacity: Joi.number().integer().min(1).required(),
  price_per_trip: Joi.number().positive().allow(null),
  currency: Joi.string().valid('SYP', 'USD').default('SYP'),
  company_name: Joi.string().max(200).allow('', null),
  contact_phone: Joi.string().max(20).allow('', null),
  is_active: Joi.boolean().default(true),
});

const updateTransportSchema = createTransportSchema.fork(
  ['type', 'name_ar', 'name_en', 'capacity'],
  (schema) => schema.optional()
);

module.exports = { createTransportSchema, updateTransportSchema };
