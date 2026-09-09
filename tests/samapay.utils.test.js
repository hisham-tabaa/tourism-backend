const test = require('node:test');
const assert = require('node:assert/strict');
const {
  formatSamaPayDate, formatAmount, normalizeBuyerIp, isPublicIp, FALLBACK_BUYER_IP,
} = require('../src/utils/samapay');

test('formatSamaPayDate renders YYYYMMDDHHmmss in Damascus time (UTC+3)', () => {
  // 2026-09-08 11:30:25 UTC → 14:30:25 in Damascus
  assert.equal(formatSamaPayDate(new Date('2026-09-08T11:30:25Z')), '20260908143025');
  // day rollover: 22:00 UTC on the 8th is 01:00 on the 9th in Damascus
  assert.equal(formatSamaPayDate(new Date('2026-09-08T22:00:00Z')), '20260909010000');
});

test('formatSamaPayDate always returns 14 digits', () => {
  assert.match(formatSamaPayDate(new Date()), /^\d{14}$/);
});

test('formatAmount gives a plain decimal string with two places', () => {
  assert.equal(formatAmount(250000), '250000.00');
  assert.equal(formatAmount('1.5'), '1.50');
  assert.equal(formatAmount(1234567890.126), '1234567890.13');
  assert.doesNotMatch(formatAmount(1e15), /e/i);
});

test('formatAmount rejects non-numeric input', () => {
  assert.throws(() => formatAmount('abc'), /amount/i);
});

test('isPublicIp rejects loopback and private ranges', () => {
  for (const ip of ['::1', '127.0.0.1', '10.0.0.4', '192.168.1.7', '172.16.0.1', '172.31.255.254', '169.254.1.1', '', '0.0.0.0']) {
    assert.equal(isPublicIp(ip), false, `${ip} must not be public`);
  }
});

test('isPublicIp accepts routable addresses', () => {
  for (const ip of ['5.134.255.20', '8.8.8.8', '172.15.0.1', '172.32.0.1']) {
    assert.equal(isPublicIp(ip), true, `${ip} must be public`);
  }
});

test('normalizeBuyerIp swaps a private address for the fallback', () => {
  assert.equal(normalizeBuyerIp('::1'), FALLBACK_BUYER_IP);
  assert.equal(normalizeBuyerIp('127.0.0.1'), FALLBACK_BUYER_IP);
  assert.equal(normalizeBuyerIp(undefined), FALLBACK_BUYER_IP);
});

test('normalizeBuyerIp keeps a public address and strips the IPv6 v4-mapped prefix', () => {
  assert.equal(normalizeBuyerIp('5.134.255.20'), '5.134.255.20');
  assert.equal(normalizeBuyerIp('::ffff:8.8.8.8'), '8.8.8.8');
});

test('normalizeBuyerIp honours an explicit fallback', () => {
  assert.equal(normalizeBuyerIp('::1', '1.2.3.4'), '1.2.3.4');
});
