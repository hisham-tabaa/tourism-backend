const Joi = require('joi');

const registerSchema = Joi.object({
  first_name: Joi.string().min(2).max(100).required(),
  last_name: Joi.string().min(2).max(100).required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(8).max(128).required(),
  phone: Joi.string().max(20).allow('', null),
  preferred_language: Joi.string().valid('ar', 'en').default('ar'),
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

const refreshTokenSchema = Joi.object({
  refresh_token: Joi.string().required(),
});

const changePasswordSchema = Joi.object({
  current_password: Joi.string().required(),
  new_password: Joi.string().min(8).max(128).required(),
});

const updateProfileSchema = Joi.object({
  first_name: Joi.string().min(2).max(100),
  last_name: Joi.string().min(2).max(100),
  phone: Joi.string().max(20).allow('', null),
  preferred_language: Joi.string().valid('ar', 'en'),
});

const emailOnlySchema = Joi.object({
  email: Joi.string().email().required(),
});

const otpCode = Joi.string().pattern(/^\d{6}$/).required().messages({
  'string.pattern.base': 'code must be 6 digits',
});

const verifyEmailSchema = Joi.object({
  email: Joi.string().email().required(),
  code: otpCode,
});

const resetPasswordSchema = Joi.object({
  email: Joi.string().email().required(),
  code: otpCode,
  password: Joi.string().min(8).max(128).required(),
});

module.exports = {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  changePasswordSchema,
  updateProfileSchema,
  emailOnlySchema,
  verifyEmailSchema,
  resetPasswordSchema,
};
