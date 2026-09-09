const crypto = require('crypto');

const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

// Cryptographically random 6-digit code, left-padded so "004213" is valid.
const generateCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');

const isExpired = (record, now = new Date()) =>
  new Date(record.expires_at).getTime() <= now.getTime();

module.exports = { generateCode, isExpired, OTP_TTL_MS, RESEND_COOLDOWN_MS, MAX_ATTEMPTS };
