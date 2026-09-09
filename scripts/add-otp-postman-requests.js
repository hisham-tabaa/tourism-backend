// One-off: splices the OTP auth requests into the Auth folder of the Postman collection.
// Works on the raw file text (not JSON.parse/stringify) so the rest of the file is left
// byte-for-byte unchanged; only the new items are inserted.
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'Tourism_System_API.postman_collection.json');
const original = fs.readFileSync(file, 'utf8');

if (original.includes('"name": "Verify Email (OTP)"')) {
  console.log('Already present — nothing to do');
  process.exit(0);
}

const eol = original.includes('\r\n') ? '\r\n' : '\n';

const requests = [
  { name: 'Verify Email (OTP)', urlPath: '/auth/verify-email', body: { email: 'customer@tourism.sy', code: '123456' } },
  { name: 'Resend Verification Code', urlPath: '/auth/resend-verification', body: { email: 'customer@tourism.sy' } },
  { name: 'Forgot Password', urlPath: '/auth/forgot-password', body: { email: 'customer@tourism.sy' } },
  { name: 'Reset Password (OTP)', urlPath: '/auth/reset-password', body: { email: 'customer@tourism.sy', code: '123456', password: 'NewPassw0rd!' } },
];

// Renders one Auth item, matching the file's existing style (8-space item indent, compact
// one-line header array, plain string url) — see the "Change Password" item for reference.
const renderItem = ({ name, urlPath, body }) => [
  '        {',
  `          "name": "${name}",`,
  '          "request": {',
  '            "method": "POST",',
  '            "header": [{"key": "Content-Type", "value": "application/json"}],',
  '            "body": {',
  '              "mode": "raw",',
  `              "raw": ${JSON.stringify(JSON.stringify(body, null, 2))}`,
  '            },',
  `            "url": "{{baseUrl}}${urlPath}"`,
  '          }',
  '        }',
].join('\n');

const block = requests.map(renderItem).join(',\n');

const logoutIdx = original.indexOf('"name": "Logout"');
if (logoutIdx === -1) throw new Error('Could not find the "Logout" request in the Auth folder');

// The closing brace of the Logout item itself (not its nested "request" object) is the
// first "\n        }" (newline + 8-space indent + brace) after the Logout name.
const closeMarker = '\n        }';
const closeIdx = original.indexOf(closeMarker, logoutIdx);
if (closeIdx === -1) throw new Error('Could not find the end of the "Logout" item');
const insertAt = closeIdx + closeMarker.length;

const insertion = (',\n' + block).split('\n').join(eol);
const updated = original.slice(0, insertAt) + insertion + original.slice(insertAt);

fs.writeFileSync(file, updated);

const auth = JSON.parse(updated).item.find((i) => i.name === 'Auth');
console.log('Auth folder now has', auth.item.length, 'requests');
