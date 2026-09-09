// One-off: appends the OTP auth requests to the Auth folder of the Postman collection.
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'Tourism_System_API.postman_collection.json');
const collection = JSON.parse(fs.readFileSync(file, 'utf8'));
const auth = collection.item.find((i) => i.name === 'Auth');

const jsonRequest = (name, urlPath, body) => ({
  name,
  request: {
    method: 'POST',
    header: [{ key: 'Content-Type', value: 'application/json' }],
    body: { mode: 'raw', raw: JSON.stringify(body, null, 2) },
    url: { raw: `{{baseUrl}}${urlPath}`, host: ['{{baseUrl}}'], path: urlPath.split('/').filter(Boolean) },
  },
});

const additions = [
  jsonRequest('Verify Email (OTP)', '/auth/verify-email', { email: '{{customerEmail}}', code: '123456' }),
  jsonRequest('Resend Verification Code', '/auth/resend-verification', { email: '{{customerEmail}}' }),
  jsonRequest('Forgot Password', '/auth/forgot-password', { email: '{{customerEmail}}' }),
  jsonRequest('Reset Password (OTP)', '/auth/reset-password', { email: '{{customerEmail}}', code: '123456', password: 'NewPassw0rd!' }),
];

for (const req of additions) {
  if (!auth.item.some((i) => i.name === req.name)) auth.item.push(req);
}
fs.writeFileSync(file, JSON.stringify(collection, null, 2) + '\n');
console.log('Auth folder now has', auth.item.length, 'requests');
