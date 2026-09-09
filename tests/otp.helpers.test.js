const test = require('node:test');
const assert = require('node:assert/strict');
const { generateCode, isExpired, OTP_TTL_MS, RESEND_COOLDOWN_MS, MAX_ATTEMPTS } = require('../src/utils/otp');

test('generateCode returns exactly 6 digits, zero-padded', () => {
  for (let i = 0; i < 200; i++) {
    const code = generateCode();
    assert.match(code, /^\d{6}$/);
  }
});

test('generateCode produces different values', () => {
  const codes = new Set(Array.from({ length: 50 }, generateCode));
  assert.ok(codes.size > 1);
});

test('isExpired is false before expires_at and true at/after it', () => {
  const now = new Date('2026-09-09T10:00:00Z');
  assert.equal(isExpired({ expires_at: new Date('2026-09-09T10:00:01Z') }, now), false);
  assert.equal(isExpired({ expires_at: new Date('2026-09-09T10:00:00Z') }, now), true);
  assert.equal(isExpired({ expires_at: '2026-09-09T09:59:59Z' }, now), true);
});

test('constants match the spec', () => {
  assert.equal(OTP_TTL_MS, 10 * 60 * 1000);
  assert.equal(RESEND_COOLDOWN_MS, 60 * 1000);
  assert.equal(MAX_ATTEMPTS, 5);
});
