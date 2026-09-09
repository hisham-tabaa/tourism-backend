const test = require('node:test');
const assert = require('node:assert/strict');
const ApiError = require('../src/utils/ApiError');

test('ApiError stores an optional machine-readable code', () => {
  const err = new ApiError(403, 'Email not verified', [], 'EMAIL_NOT_VERIFIED');
  assert.equal(err.statusCode, 403);
  assert.equal(err.code, 'EMAIL_NOT_VERIFIED');
  assert.deepEqual(err.errors, []);
});

test('ApiError code defaults to null', () => {
  assert.equal(ApiError.badRequest('x').code, null);
});
