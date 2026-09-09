const bcrypt = require('bcryptjs');
const { OtpCode } = require('../models');
const ApiError = require('../utils/ApiError');
const { generateCode, isExpired, OTP_TTL_MS, RESEND_COOLDOWN_MS, MAX_ATTEMPTS } = require('../utils/otp');

const INVALID_MESSAGE = 'Invalid or expired code';

class OtpService {
  // Creates a fresh code for (user, purpose), invalidating older ones.
  // Returns the plain code — only the email service / logger may see it.
  async issue(user, purpose) {
    const latest = await OtpCode.findOne({
      where: { user_id: user.id, purpose, consumed_at: null },
      order: [['createdAt', 'DESC']],
    });
    if (latest && Date.now() - new Date(latest.createdAt).getTime() < RESEND_COOLDOWN_MS) {
      throw ApiError.tooMany('Please wait before requesting another code');
    }

    await OtpCode.update(
      { consumed_at: new Date() },
      { where: { user_id: user.id, purpose, consumed_at: null } }
    );

    const code = generateCode();
    await OtpCode.create({
      user_id: user.id,
      purpose,
      code_hash: await bcrypt.hash(code, 10),
      expires_at: new Date(Date.now() + OTP_TTL_MS),
    });
    return code;
  }

  async verify(user, purpose, code) {
    const record = await OtpCode.findOne({
      where: { user_id: user.id, purpose, consumed_at: null },
      order: [['createdAt', 'DESC']],
    });
    if (!record || isExpired(record) || record.attempts >= MAX_ATTEMPTS) {
      throw ApiError.badRequest(INVALID_MESSAGE);
    }

    const matches = await bcrypt.compare(String(code), record.code_hash);
    if (!matches) {
      // Atomic SQL increment: concurrent wrong guesses must each count toward MAX_ATTEMPTS.
      await record.increment('attempts');
      throw ApiError.badRequest(INVALID_MESSAGE);
    }

    await record.update({ consumed_at: new Date() });
    return true;
  }
}

module.exports = new OtpService();
