const test = require('node:test');
const assert = require('node:assert/strict');
process.env.SMTP_USER = 'sender@example.com';
const { buildMessage } = require('../src/services/email.service');

test('Arabic is the default template and contains the code', () => {
  const m = buildMessage({ to: 'a@b.c', name: 'Hisham', code: '123456', purpose: 'verify_email', lang: 'ar' });
  assert.equal(m.to, 'a@b.c');
  assert.match(m.subject, /تفعيل/);
  assert.match(m.html, /dir="rtl"/);
  assert.match(m.html, /123456/);
  assert.match(m.text, /123456/);
});

test('English template for lang=en and reset purpose', () => {
  const m = buildMessage({ to: 'a@b.c', name: 'Hisham', code: '654321', purpose: 'reset_password', lang: 'en' });
  assert.match(m.subject, /reset/i);
  assert.match(m.html, /dir="ltr"/);
  assert.match(m.html, /654321/);
});

test('name is HTML-escaped', () => {
  const m = buildMessage({ to: 'a@b.c', name: '<b>x</b>', code: '000000', purpose: 'verify_email', lang: 'en' });
  assert.ok(!m.html.includes('<b>x</b>'));
  assert.ok(m.html.includes('&lt;b&gt;x&lt;/b&gt;'));
});

test('from falls back to SMTP_USER', () => {
  delete process.env.MAIL_FROM;
  const m = buildMessage({ to: 'a@b.c', name: 'x', code: '000000', purpose: 'verify_email', lang: 'en' });
  assert.match(m.from, /sender@example\.com/);
});
