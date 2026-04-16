const Joi = require('joi');

const idParamSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
});

const paginationSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  sort_by: Joi.string().default('created_at'),
  sort_order: Joi.string().valid('ASC', 'DESC').default('DESC'),
});

const categorySchema = Joi.object({
  name_ar: Joi.string().max(200).required(),
  name_en: Joi.string().max(200).required(),
  description_ar: Joi.string().allow('', null),
  description_en: Joi.string().allow('', null),
  icon: Joi.string().max(100).allow('', null),
  is_active: Joi.boolean().default(true),
  sort_order: Joi.number().integer().default(0),
});

const destinationSchema = Joi.object({
  name_ar: Joi.string().max(200).required(),
  name_en: Joi.string().max(200).required(),
  country_ar: Joi.string().max(100).allow('', null),
  country_en: Joi.string().max(100).allow('', null),
  country_code: Joi.string().max(3).allow('', null),
  is_active: Joi.boolean().default(true),
});

const articleSchema = Joi.object({
  title_ar: Joi.string().max(300).required(),
  title_en: Joi.string().max(300).required(),
  content_ar: Joi.string().allow('', null),
  content_en: Joi.string().allow('', null),
  excerpt_ar: Joi.string().max(500).allow('', null),
  excerpt_en: Joi.string().max(500).allow('', null),
  status: Joi.string().valid('draft', 'published').default('draft'),
});

const userManagementSchema = Joi.object({
  first_name: Joi.string().min(2).max(100),
  last_name: Joi.string().min(2).max(100),
  email: Joi.string().email(),
  role: Joi.string().valid('customer', 'employee', 'admin'),
  is_active: Joi.boolean(),
  phone: Joi.string().max(20).allow('', null),
});

module.exports = {
  idParamSchema,
  paginationSchema,
  categorySchema,
  destinationSchema,
  articleSchema,
  userManagementSchema,
};
