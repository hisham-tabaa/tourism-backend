// Syria has used a fixed UTC+3 offset (no DST) since October 2022.
const DAMASCUS_OFFSET_MS = 3 * 60 * 60 * 1000;

const pad = (n) => String(n).padStart(2, '0');

// Merchant Kit expects YYYYMMDDHHmmss in local (Damascus) time.
const formatSamaPayDate = (date = new Date()) => {
  const d = new Date(date.getTime() + DAMASCUS_OFFSET_MS);
  return (
    d.getUTCFullYear() +
    pad(d.getUTCMonth() + 1) +
    pad(d.getUTCDate()) +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds())
  );
};

// Plain decimal with two places; toFixed never produces exponent notation below 1e21.
const formatAmount = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`Invalid amount: ${value}`);
  return n.toFixed(2);
};

// The gateway rejects loopback/private addresses, which is all we ever see on a
// local run or behind a proxy that strips X-Forwarded-For. Fall back to the
// public address SamaPay ships in its own "Merchant Integration" collection.
const FALLBACK_BUYER_IP = '5.134.255.20';

const isPublicIp = (ip) => {
  if (!ip) return false;
  const a = String(ip).replace(/^::ffff:/, '');
  if (a === '::1' || a === '0.0.0.0') return false;
  return !(
    /^127\./.test(a) ||
    /^10\./.test(a) ||
    /^192\.168\./.test(a) ||
    /^169\.254\./.test(a) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(a) ||
    /^f[cd]/i.test(a)
  );
};

const normalizeBuyerIp = (ip, fallback = process.env.SAMAPAY_FALLBACK_BUYER_IP || FALLBACK_BUYER_IP) => {
  const a = String(ip || '').replace(/^::ffff:/, '');
  return isPublicIp(a) ? a : fallback;
};

module.exports = { formatSamaPayDate, formatAmount, normalizeBuyerIp, isPublicIp, FALLBACK_BUYER_IP };
