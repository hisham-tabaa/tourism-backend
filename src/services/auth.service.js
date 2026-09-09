const jwt = require('jsonwebtoken');
const { User } = require('../models');
const ApiError = require('../utils/ApiError');
const otpService = require('./otp.service');
const emailService = require('./email.service');

const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_TIME_MINUTES = 30;

class AuthService {
  generateAccessToken(user) {
    return jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
    );
  }

  generateRefreshToken(user) {
    return jwt.sign(
      { id: user.id },
      process.env.JWT_REFRESH_SECRET,
      { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }
    );
  }

  async register(data) {
    const existing = await User.findOne({ where: { email: data.email } });
    if (existing) {
      throw ApiError.conflict('Email already registered');
    }

    const user = await User.create({ ...data, is_verified: false });
    await this.sendVerificationCode(user);
    return { user };
  }

  async sendVerificationCode(user) {
    const code = await otpService.issue(user, 'verify_email');
    await emailService.sendOtp({
      to: user.email,
      name: user.first_name,
      code,
      purpose: 'verify_email',
      lang: user.preferred_language,
    });
  }

  async login(email, password) {
    const user = await User.findOne({ where: { email } });
    if (!user) {
      throw ApiError.unauthorized('Invalid email or password');
    }

    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      const mins = Math.ceil((new Date(user.locked_until) - new Date()) / 60000);
      throw ApiError.forbidden(`Account locked. Try again in ${mins} minutes`);
    }

    if (!user.password) {
      throw ApiError.unauthorized('Please login with your social account');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      const attempts = user.failed_login_attempts + 1;
      const updates = { failed_login_attempts: attempts };
      if (attempts >= MAX_LOGIN_ATTEMPTS) {
        updates.locked_until = new Date(Date.now() + LOCK_TIME_MINUTES * 60000);
        updates.failed_login_attempts = 0;
      }
      await user.update(updates);
      throw ApiError.unauthorized('Invalid email or password');
    }

    if (!user.is_active) {
      throw ApiError.forbidden('Account is deactivated');
    }

    if (!user.is_verified) {
      throw new ApiError(403, 'Email not verified', [], 'EMAIL_NOT_VERIFIED');
    }

    await user.update({
      failed_login_attempts: 0,
      locked_until: null,
      last_login: new Date(),
    });

    const accessToken = this.generateAccessToken(user);
    const refreshToken = this.generateRefreshToken(user);
    await user.update({ refresh_token: refreshToken });

    return { user, accessToken, refreshToken };
  }

  async refreshToken(token) {
    const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    const user = await User.findByPk(decoded.id);

    if (!user || user.refresh_token !== token) {
      throw ApiError.unauthorized('Invalid refresh token');
    }

    const accessToken = this.generateAccessToken(user);
    const newRefreshToken = this.generateRefreshToken(user);
    await user.update({ refresh_token: newRefreshToken });

    return { accessToken, refreshToken: newRefreshToken };
  }

  async logout(userId) {
    await User.update({ refresh_token: null }, { where: { id: userId } });
  }

  async verifyEmail(email, code) {
    const user = await User.findOne({ where: { email } });
    if (!user) throw ApiError.badRequest('Invalid or expired code');
    if (user.is_verified) throw ApiError.badRequest('Email already verified');

    await otpService.verify(user, 'verify_email', code);

    const accessToken = this.generateAccessToken(user);
    const refreshToken = this.generateRefreshToken(user);
    await user.update({ is_verified: true, refresh_token: refreshToken, last_login: new Date() });

    return { user, accessToken, refreshToken };
  }

  // Always resolves: the controller replies 200 whether or not the account exists.
  async resendVerification(email) {
    const user = await User.findOne({ where: { email } });
    if (user && !user.is_verified) {
      await this.sendVerificationCode(user);
    }
  }

  async forgotPassword(email) {
    const user = await User.findOne({ where: { email } });
    if (!user) return;

    const code = await otpService.issue(user, 'reset_password');
    await emailService.sendOtp({
      to: user.email,
      name: user.first_name,
      code,
      purpose: 'reset_password',
      lang: user.preferred_language,
    });
  }

  async resetPassword(email, code, newPassword) {
    const user = await User.findOne({ where: { email } });
    if (!user) throw ApiError.badRequest('Invalid or expired code');

    await otpService.verify(user, 'reset_password', code);

    user.password = newPassword; // hashed by the beforeUpdate hook
    user.refresh_token = null;   // sign out every existing session
    user.failed_login_attempts = 0;
    user.locked_until = null;
    await user.save();
  }

  async changePassword(userId, currentPassword, newPassword) {
    const user = await User.findByPk(userId);
    if (!user) throw ApiError.notFound('User not found');

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      throw ApiError.unauthorized('Current password is incorrect');
    }

    user.password = newPassword;
    await user.save();
  }

  async updateProfile(userId, data) {
    const user = await User.findByPk(userId);
    if (!user) throw ApiError.notFound('User not found');
    await user.update(data);
    return user;
  }

  async getProfile(userId) {
    const user = await User.findByPk(userId);
    if (!user) throw ApiError.notFound('User not found');
    return user;
  }
}

module.exports = new AuthService();
