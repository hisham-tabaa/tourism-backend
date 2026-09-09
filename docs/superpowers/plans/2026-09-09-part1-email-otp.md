# Part 1 — Email OTP (account activation + password reset) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** New accounts must verify their email with a 6-digit code before logging in, and users can reset a forgotten password with a code — both delivered through Gmail SMTP.

**Architecture:** Backend adds an `otp_codes` table, a pure `otp` helper + DB-backed `otp.service`, a nodemailer-based `email.service` with a `log` driver for development, and four public `/api/auth/*` endpoints. Frontend adds a `/verify-email` page and rewires `Register`, `Login`, and `ForgotPassword` to the new endpoints.

**Tech Stack:** Node 24, Express 4, Sequelize 6 / MySQL, bcryptjs, nodemailer, Joi, `node --test`; React 19, Vite, MUI, react-router 7, axios, i18next.

**Spec:** `docs/superpowers/specs/2026-09-09-otp-payment-docker-design.md` (Part 1).

## Global Constraints

- Two sibling repos: backend at `tourism-backend/` (this repo), frontend at `../tourism-website/`. Each has its own git history; commit in the repo you changed.
- Backend style: CommonJS, 2-space indent, single quotes, semicolons, services are singleton class instances (`module.exports = new XService()`), controllers are `exports.fn = async (req, res, next) => { try {…} catch (error) { next(error); } }`.
- Frontend style: ESM, no semicolons, single quotes, MUI `sx` props, Arabic comments are fine, translations via `t('ns.key', 'fallback')`.
- OTP: 6 digits, bcrypt cost 10, TTL 10 minutes, max 5 attempts, resend cooldown 60 s.
- `forgot-password` and `resend-verification` must return 200 whether or not the email exists.
- Access/refresh tokens are stored in `localStorage` under `accessToken` / `refreshToken` (existing convention in `Login.jsx` and `axios.js`).
- Run backend commands from `tourism-backend/`, frontend commands from `tourism-website/`.

---

## File map

**Backend (create):** `src/utils/otp.js`, `src/models/OtpCode.js`, `src/services/otp.service.js`, `src/services/email.service.js`, `tests/otp.helpers.test.js`, `tests/email.template.test.js`, `scripts/add-otp-postman-requests.js`
**Backend (modify):** `package.json`, `src/utils/ApiError.js`, `src/middleware/errorHandler.js`, `src/models/index.js`, `src/services/auth.service.js`, `src/controllers/auth.controller.js`, `src/validators/auth.validator.js`, `src/routes/auth.routes.js`, `src/app.js`, `.env.example`, `Tourism_System_API.postman_collection.json`
**Frontend (create):** `src/pages/Auth/VerifyEmail.jsx`
**Frontend (modify):** `src/App.jsx`, `src/API/axios.js`, `src/pages/Auth/Register.jsx`, `src/pages/Auth/Login.jsx`, `src/pages/Auth/ForgotPassword.jsx`, `src/Translate/ar.json`, `src/Translate/en.json`

---

### Task 1: Test runner + pure OTP helpers

**Files:**
- Modify: `package.json` (scripts + dependency)
- Create: `src/utils/otp.js`
- Test: `tests/otp.helpers.test.js`

**Interfaces:**
- Produces: `generateCode(): string` (6 digits, zero-padded), `isExpired(record: { expires_at: Date|string }, now?: Date): boolean`, constants `OTP_TTL_MS`, `RESEND_COOLDOWN_MS`, `MAX_ATTEMPTS`.

- [ ] **Step 1: Add the test script and nodemailer dependency**

Run:
```bash
npm install nodemailer@^7
npm pkg set scripts.test="node --test"
```
Expected: `package.json` now has `"test": "node --test"` and `"nodemailer": "^7.x.x"` under dependencies.

- [ ] **Step 2: Write the failing test**

Create `tests/otp.helpers.test.js`:
```js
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
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `npm test`
Expected: FAIL with `Cannot find module '../src/utils/otp'`.

- [ ] **Step 4: Implement the helpers**

Create `src/utils/otp.js`:
```js
const crypto = require('crypto');

const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

// Cryptographically random 6-digit code, left-padded so "004213" is valid.
const generateCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');

const isExpired = (record, now = new Date()) =>
  new Date(record.expires_at).getTime() <= now.getTime();

module.exports = { generateCode, isExpired, OTP_TTL_MS, RESEND_COOLDOWN_MS, MAX_ATTEMPTS };
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npm test`
Expected: `# pass 4`, `# fail 0`.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json src/utils/otp.js tests/otp.helpers.test.js
git commit -m "feat(otp): add node test runner, nodemailer dep, and pure OTP helpers"
```

---

### Task 2: `ApiError.code` and error-handler passthrough

**Files:**
- Modify: `src/utils/ApiError.js`
- Modify: `src/middleware/errorHandler.js`
- Test: `tests/api-error.test.js`

**Interfaces:**
- Produces: `new ApiError(statusCode, message, errors = [], code = null)`; error JSON body gains `code` when set. Used by Task 6 (`EMAIL_NOT_VERIFIED`).

- [ ] **Step 1: Write the failing test**

Create `tests/api-error.test.js`:
```js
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test`
Expected: FAIL — `err.code` is `undefined`, not `'EMAIL_NOT_VERIFIED'`.

- [ ] **Step 3: Implement**

In `src/utils/ApiError.js` replace the constructor:
```js
  constructor(statusCode, message, errors = [], code = null) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.code = code;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
```

In `src/middleware/errorHandler.js` replace the final `res.status(...).json({...})` block:
```js
  res.status(error.statusCode).json({
    success: false,
    message: error.message,
    ...(error.code && { code: error.code }),
    errors: error.errors.length > 0 ? error.errors : undefined,
    ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
  });
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm test`
Expected: `# pass 6`, `# fail 0`.

- [ ] **Step 5: Commit**

```bash
git add src/utils/ApiError.js src/middleware/errorHandler.js tests/api-error.test.js
git commit -m "feat(errors): optional machine-readable code on ApiError responses"
```

---

### Task 3: `OtpCode` model

**Files:**
- Create: `src/models/OtpCode.js`
- Modify: `src/models/index.js`

**Interfaces:**
- Produces: Sequelize model `OtpCode` with columns `id, user_id, purpose, code_hash, expires_at, attempts, consumed_at, created_at`; association `User.hasMany(OtpCode)` / `OtpCode.belongsTo(User)`. Exported from `src/models/index.js`.

- [ ] **Step 1: Create the model**

Create `src/models/OtpCode.js`:
```js
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const OtpCode = sequelize.define('OtpCode', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true,
  },
  user_id: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
  },
  purpose: {
    type: DataTypes.ENUM('verify_email', 'reset_password'),
    allowNull: false,
  },
  code_hash: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },
  expires_at: {
    type: DataTypes.DATE,
    allowNull: false,
  },
  attempts: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  consumed_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },
}, {
  tableName: 'otp_codes',
  updatedAt: false,
  indexes: [
    { fields: ['user_id', 'purpose'] },
  ],
});

module.exports = OtpCode;
```

- [ ] **Step 2: Register it in `src/models/index.js`**

Add after `const Article = require('./Article');`:
```js
const OtpCode = require('./OtpCode');
```
Add after the `// ── Article associations ──` block:
```js
// ── OTP associations ──
User.hasMany(OtpCode, { foreignKey: 'user_id', onDelete: 'CASCADE' });
OtpCode.belongsTo(User, { foreignKey: 'user_id' });
```
Add `OtpCode,` to the `module.exports` object (after `Article,`).

- [ ] **Step 3: Verify the table is created**

With a running MySQL and a valid `.env`, run: `npm run dev` and stop it with Ctrl+C after `Database synced`.
Then run: `node -e "require('dotenv').config(); const {sequelize}=require('./src/models'); sequelize.getQueryInterface().describeTable('otp_codes').then(t=>{console.log(Object.keys(t)); process.exit(0)})"`
Expected: `[ 'id', 'user_id', 'purpose', 'code_hash', 'expires_at', 'attempts', 'consumed_at', 'created_at' ]`

- [ ] **Step 4: Commit**

```bash
git add src/models/OtpCode.js src/models/index.js
git commit -m "feat(otp): OtpCode model and user association"
```

---

### Task 4: `otp.service` (issue / verify)

**Files:**
- Create: `src/services/otp.service.js`

**Interfaces:**
- Consumes: `OtpCode` (Task 3), helpers from `src/utils/otp.js` (Task 1), `ApiError.tooMany`, `ApiError.badRequest`.
- Produces: `otpService.issue(user, purpose): Promise<string>` (returns plain code), `otpService.verify(user, purpose, code): Promise<true>`; both throw `ApiError`.

- [ ] **Step 1: Implement the service**

Create `src/services/otp.service.js`:
```js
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
      order: [['createdAt', 'DESC']], // Sequelize attribute name; the column is created_at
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
      order: [['createdAt', 'DESC']], // Sequelize attribute name; the column is created_at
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
```

- [ ] **Step 2: Smoke-test against the database**

Run (MySQL up, `.env` valid, seeded):
```bash
node -e "
require('dotenv').config();
const { User } = require('./src/models');
const otp = require('./src/services/otp.service');
(async () => {
  const user = await User.findOne({ where: { email: 'customer@tourism.sy' } });
  const code = await otp.issue(user, 'verify_email');
  console.log('code', code);
  await otp.issue(user, 'verify_email').catch(e => console.log('cooldown ->', e.statusCode, e.message));
  await otp.verify(user, 'verify_email', '000000').catch(e => console.log('wrong ->', e.statusCode, e.message));
  console.log('right ->', await otp.verify(user, 'verify_email', code));
  await otp.verify(user, 'verify_email', code).catch(e => console.log('reuse ->', e.statusCode, e.message));
  process.exit(0);
})();"
```
The cooldown is checked immediately after the first `issue` — a successful `verify` consumes the code, and the cooldown (by design) only looks at non-consumed codes. If the very first `issue` throws 429, a previous run left a fresh code: wait 60 s and rerun.
Expected output (code differs):
```
code 483920
cooldown -> 429 Please wait before requesting another code
wrong -> 400 Invalid or expired code
right -> true
reuse -> 400 Invalid or expired code
```

- [ ] **Step 3: Commit**

```bash
git add src/services/otp.service.js
git commit -m "feat(otp): issue/verify service with cooldown, expiry and attempt limit"
```

---

### Task 5: `email.service` (Gmail SMTP + log driver)

**Files:**
- Create: `src/services/email.service.js`
- Test: `tests/email.template.test.js`

**Interfaces:**
- Produces: `emailService.sendOtp({ to, name, code, purpose, lang }): Promise`, and exported pure `buildMessage(params)` returning `{ from, to, subject, text, html }`.

- [ ] **Step 1: Write the failing test**

Create `tests/email.template.test.js`:
```js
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test`
Expected: FAIL with `Cannot find module '../src/services/email.service'`.

- [ ] **Step 3: Implement**

Create `src/services/email.service.js`:
```js
const nodemailer = require('nodemailer');
const logger = require('../utils/logger');

const resolveDriver = () =>
  process.env.EMAIL_DRIVER || (process.env.NODE_ENV === 'production' ? 'smtp' : 'log');

let transporter = null;
const getTransporter = () => {
  if (!transporter) {
    const port = parseInt(process.env.SMTP_PORT, 10) || 465;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
};

const escapeHtml = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const TEMPLATES = {
  verify_email: {
    ar: {
      subject: 'رمز تفعيل حسابك',
      title: 'تفعيل الحساب',
      intro: (name) => `مرحباً ${name}، استخدم الرمز التالي لتفعيل حسابك:`,
      footer: 'الرمز صالح لمدة 10 دقائق. إن لم تطلب هذا الرمز فتجاهل هذه الرسالة.',
    },
    en: {
      subject: 'Your account verification code',
      title: 'Verify your account',
      intro: (name) => `Hi ${name}, use the code below to verify your account:`,
      footer: 'The code is valid for 10 minutes. If you did not request it, ignore this email.',
    },
  },
  reset_password: {
    ar: {
      subject: 'رمز إعادة تعيين كلمة المرور',
      title: 'إعادة تعيين كلمة المرور',
      intro: (name) => `مرحباً ${name}، استخدم الرمز التالي لإعادة تعيين كلمة المرور:`,
      footer: 'الرمز صالح لمدة 10 دقائق. إن لم تطلب إعادة التعيين فتجاهل هذه الرسالة.',
    },
    en: {
      subject: 'Your password reset code',
      title: 'Reset your password',
      intro: (name) => `Hi ${name}, use the code below to reset your password:`,
      footer: 'The code is valid for 10 minutes. If you did not request a reset, ignore this email.',
    },
  },
};

const buildMessage = ({ to, name, code, purpose, lang }) => {
  const language = lang === 'en' ? 'en' : 'ar';
  const t = TEMPLATES[purpose][language];
  const safeName = escapeHtml(name);
  const dir = language === 'en' ? 'ltr' : 'rtl';
  return {
    from: process.env.MAIL_FROM || `"Tourism Office" <${process.env.SMTP_USER}>`,
    to,
    subject: t.subject,
    text: `${t.intro(String(name ?? ''))}\n\n${code}\n\n${t.footer}`,
    html: `<div dir="${dir}" style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #e2e8f0;border-radius:8px">
  <h2 style="color:#0a2540;margin-top:0">${t.title}</h2>
  <p>${t.intro(safeName)}</p>
  <p style="font-size:32px;letter-spacing:8px;font-weight:bold;color:#3397b8;text-align:center;margin:24px 0">${code}</p>
  <p style="color:#64748b;font-size:13px">${t.footer}</p>
</div>`,
  };
};

class EmailService {
  // Resolves when the message is handed to SMTP (or logged). Rejects on transport failure.
  async sendOtp(params) {
    const message = buildMessage(params);
    if (resolveDriver() === 'log') {
      logger.info(`[email:log] to=${message.to} subject="${message.subject}" code=${params.code}`);
      return { logged: true };
    }
    const info = await getTransporter().sendMail(message);
    logger.info(`[email:smtp] sent to=${message.to} id=${info.messageId}`);
    return info;
  }
}

module.exports = new EmailService();
module.exports.buildMessage = buildMessage;
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm test`
Expected: `# pass 10`, `# fail 0`.

- [ ] **Step 5: Commit**

```bash
git add src/services/email.service.js tests/email.template.test.js
git commit -m "feat(email): nodemailer OTP sender with bilingual templates and log driver"
```

---

### Task 6: Auth endpoints (backend)

**Files:**
- Modify: `src/services/auth.service.js`
- Modify: `src/controllers/auth.controller.js`
- Modify: `src/validators/auth.validator.js`
- Modify: `src/routes/auth.routes.js`
- Modify: `src/app.js:89-95`
- Modify: `.env.example`

**Interfaces:**
- Consumes: `otpService.issue/verify` (Task 4), `emailService.sendOtp` (Task 5), `ApiError` 4-arg (Task 2).
- Produces HTTP contract:
  - `POST /api/auth/register` → 201 `{ success, message: 'Verification code sent', data: { email, requires_verification: true } }`
  - `POST /api/auth/login` (unverified) → 403 `{ success: false, message: 'Email not verified', code: 'EMAIL_NOT_VERIFIED' }`
  - `POST /api/auth/verify-email` `{ email, code }` → 200 `{ success, message: 'Email verified', data: { user, access_token, refresh_token } }`
  - `POST /api/auth/resend-verification` `{ email }` → 200
  - `POST /api/auth/forgot-password` `{ email }` → 200
  - `POST /api/auth/reset-password` `{ email, code, password }` → 200

- [ ] **Step 1: Update `src/services/auth.service.js`**

Replace the `require` lines at the top with:
```js
const jwt = require('jsonwebtoken');
const { User } = require('../models');
const ApiError = require('../utils/ApiError');
const otpService = require('./otp.service');
const emailService = require('./email.service');
```

Replace the whole `register` method:
```js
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
```

In `login`, directly after the block
```js
    if (!user.is_active) {
      throw ApiError.forbidden('Account is deactivated');
    }
```
insert:
```js
    if (!user.is_verified) {
      throw new ApiError(403, 'Email not verified', [], 'EMAIL_NOT_VERIFIED');
    }
```

Add these methods after `logout(userId)`:
```js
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
```

- [ ] **Step 2: Update `src/validators/auth.validator.js`**

Add before `module.exports`:
```js
const emailOnlySchema = Joi.object({
  email: Joi.string().email().required(),
});

const otpCode = Joi.string().pattern(/^\d{6}$/).required().messages({
  'string.pattern.base': 'code must be 6 digits',
});

const verifyEmailSchema = Joi.object({
  email: Joi.string().email().required(),
  code: otpCode,
});

const resetPasswordSchema = Joi.object({
  email: Joi.string().email().required(),
  code: otpCode,
  password: Joi.string().min(8).max(128).required(),
});
```
And extend `module.exports` with `emailOnlySchema, verifyEmailSchema, resetPasswordSchema,`.

- [ ] **Step 3: Update `src/controllers/auth.controller.js`**

Replace `exports.register`:
```js
exports.register = async (req, res, next) => {
  try {
    const { user } = await authService.register(req.body);
    res.status(201).json({
      success: true,
      message: 'Verification code sent',
      data: { email: user.email, requires_verification: true },
    });
  } catch (error) {
    next(error);
  }
};
```
Append at the end of the file:
```js
exports.verifyEmail = async (req, res, next) => {
  try {
    const result = await authService.verifyEmail(req.body.email, req.body.code);
    res.json({
      success: true,
      message: 'Email verified',
      data: {
        user: result.user,
        access_token: result.accessToken,
        refresh_token: result.refreshToken,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.resendVerification = async (req, res, next) => {
  try {
    await authService.resendVerification(req.body.email);
    res.json({ success: true, message: 'If the account exists and is not verified, a new code has been sent' });
  } catch (error) {
    next(error);
  }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    await authService.forgotPassword(req.body.email);
    res.json({ success: true, message: 'If the account exists, a reset code has been sent' });
  } catch (error) {
    next(error);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    await authService.resetPassword(req.body.email, req.body.code, req.body.password);
    res.json({ success: true, message: 'Password reset successfully' });
  } catch (error) {
    next(error);
  }
};
```

- [ ] **Step 4: Update `src/routes/auth.routes.js`**

Replace the destructured import:
```js
const {
  registerSchema, loginSchema, refreshTokenSchema,
  changePasswordSchema, updateProfileSchema,
  emailOnlySchema, verifyEmailSchema, resetPasswordSchema,
} = require('../validators/auth.validator');
```
Insert after the `refresh-token` route:
```js
router.post('/verify-email', validate(verifyEmailSchema), authController.verifyEmail);
router.post('/resend-verification', validate(emailOnlySchema), authController.resendVerification);
router.post('/forgot-password', validate(emailOnlySchema), authController.forgotPassword);
router.post('/reset-password', validate(resetPasswordSchema), authController.resetPassword);
```

- [ ] **Step 5: Apply the strict limiter in `src/app.js`**

Replace
```js
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
```
with
```js
[
  '/api/auth/login', '/api/auth/register', '/api/auth/verify-email',
  '/api/auth/resend-verification', '/api/auth/forgot-password', '/api/auth/reset-password',
].forEach((path) => app.use(path, authLimiter));
```

- [ ] **Step 6: Document env in `.env.example`**

Append:
```
# Email (OTP). EMAIL_DRIVER=log prints codes to the console instead of sending.
EMAIL_DRIVER=log
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your@gmail.com
SMTP_PASS=your_16_char_gmail_app_password
MAIL_FROM="Tourism Office <your@gmail.com>"
```
Also add `EMAIL_DRIVER=log` to your local `.env`.

- [ ] **Step 7: Run the unit tests (nothing should regress)**

Run: `npm test`
Expected: `# pass 10`, `# fail 0`.

- [ ] **Step 8: Manual HTTP verification with `EMAIL_DRIVER=log`**

Start `npm run dev`, then in a second terminal (Git Bash):
```bash
B=http://localhost:5000/api/auth
curl -s -X POST $B/register -H 'Content-Type: application/json' -d '{"first_name":"Test","last_name":"User","email":"otp1@example.com","password":"Passw0rd!"}'
```
Expected: `{"success":true,"message":"Verification code sent","data":{"email":"otp1@example.com","requires_verification":true}}` and the dev console shows `[email:log] to=otp1@example.com subject="رمز تفعيل حسابك" code=NNNNNN`.
```bash
curl -s -X POST $B/login -H 'Content-Type: application/json' -d '{"email":"otp1@example.com","password":"Passw0rd!"}'
```
Expected: HTTP 403 `{"success":false,"message":"Email not verified","code":"EMAIL_NOT_VERIFIED"}`.
```bash
curl -s -X POST $B/verify-email -H 'Content-Type: application/json' -d '{"email":"otp1@example.com","code":"000000"}'
```
Expected: 400 `Invalid or expired code` (unless you were astronomically lucky).
```bash
curl -s -X POST $B/verify-email -H 'Content-Type: application/json' -d '{"email":"otp1@example.com","code":"<code from console>"}'
```
Expected: 200 with `access_token` and `refresh_token`; login now succeeds.
```bash
curl -s -X POST $B/forgot-password -H 'Content-Type: application/json' -d '{"email":"otp1@example.com"}'
curl -s -X POST $B/forgot-password -H 'Content-Type: application/json' -d '{"email":"nobody@example.com"}'
```
Expected: both 200 with the same generic message; only the first logs a code.
```bash
curl -s -X POST $B/reset-password -H 'Content-Type: application/json' -d '{"email":"otp1@example.com","code":"<reset code>","password":"NewPassw0rd!"}'
curl -s -X POST $B/login -H 'Content-Type: application/json' -d '{"email":"otp1@example.com","password":"NewPassw0rd!"}'
```
Expected: 200 `Password reset successfully`, then a successful login.

- [ ] **Step 9: Commit**

```bash
git add src/services/auth.service.js src/controllers/auth.controller.js src/validators/auth.validator.js src/routes/auth.routes.js src/app.js .env.example
git commit -m "feat(auth): email verification and password reset via OTP"
```

---

### Task 7: Postman collection entries

**Files:**
- Create: `scripts/add-otp-postman-requests.js`
- Modify: `Tourism_System_API.postman_collection.json`

- [ ] **Step 1: Write the script**

Create `scripts/add-otp-postman-requests.js`:
```js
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
```

- [ ] **Step 2: Run it and check**

Run: `node scripts/add-otp-postman-requests.js`
Expected: `Auth folder now has 14 requests` (10 existing + 4).
Run: `node -e "const c=require('./Tourism_System_API.postman_collection.json');console.log(c.item.find(i=>i.name==='Auth').item.map(i=>i.name).join('\n'))"`
Expected: the four new names appear at the end of the list.

- [ ] **Step 3: Commit**

```bash
git add scripts/add-otp-postman-requests.js Tourism_System_API.postman_collection.json
git commit -m "docs(postman): add OTP verification and password reset requests"
```

---

### Task 8: Frontend translations + axios auth endpoints

**Files:**
- Modify: `../tourism-website/src/Translate/ar.json`
- Modify: `../tourism-website/src/Translate/en.json`
- Modify: `../tourism-website/src/API/axios.js:16-24`

**Interfaces:**
- Produces i18n keys under `auth`: `otp_title, otp_subtitle, otp_code, otp_verify, otp_verifying, otp_resend, otp_resend_in, otp_sent, otp_invalid, otp_resend_failed, otp_no_email, email_not_verified, verify_now, already_verified, go_to_login`.

- [ ] **Step 1: Add Arabic keys**

In `src/Translate/ar.json`, replace
```
    "passwordRequired": "كلمة المرور مطلوبة"
  },
```
with
```
    "passwordRequired": "كلمة المرور مطلوبة",
    "otp_title": "تحقق من بريدك الإلكتروني",
    "otp_subtitle": "أرسلنا رمزاً من 6 أرقام إلى",
    "otp_code": "رمز التحقق",
    "otp_verify": "تأكيد الرمز",
    "otp_verifying": "جاري التحقق...",
    "otp_resend": "إعادة إرسال الرمز",
    "otp_resend_in": "إعادة الإرسال بعد {{seconds}} ثانية",
    "otp_sent": "تم إرسال رمز جديد إلى بريدك",
    "otp_invalid": "الرمز غير صحيح أو منتهي الصلاحية",
    "otp_resend_failed": "تعذر إرسال الرمز، حاول مرة أخرى",
    "otp_no_email": "لم نجد بريداً للتحقق منه. أنشئ حساباً أولاً.",
    "email_not_verified": "حسابك غير مفعّل بعد. تحقق من بريدك الإلكتروني للمتابعة.",
    "verify_now": "تحقق الآن",
    "already_verified": "هذا الحساب مفعّل مسبقاً، يمكنك تسجيل الدخول.",
    "go_to_login": "الذهاب لتسجيل الدخول"
  },
```

- [ ] **Step 2: Add English keys**

In `src/Translate/en.json`, replace
```
    "passwordRequired": "Password is required"
  },
```
with
```
    "passwordRequired": "Password is required",
    "otp_title": "Check your email",
    "otp_subtitle": "We sent a 6-digit code to",
    "otp_code": "Verification code",
    "otp_verify": "Verify code",
    "otp_verifying": "Verifying...",
    "otp_resend": "Resend code",
    "otp_resend_in": "Resend in {{seconds}}s",
    "otp_sent": "A new code was sent to your email",
    "otp_invalid": "The code is invalid or has expired",
    "otp_resend_failed": "Could not send the code, please try again",
    "otp_no_email": "No email to verify. Please register first.",
    "email_not_verified": "Your account is not verified yet. Check your email to continue.",
    "verify_now": "Verify now",
    "already_verified": "This account is already verified, you can log in.",
    "go_to_login": "Go to login"
  },
```

- [ ] **Step 3: Verify both files still parse**

Run (from `tourism-website/`): `node -e "for (const f of ['ar','en']) { const d=require('./src/Translate/'+f+'.json'); console.log(f, d.auth.otp_title, '|', d.auth.otp_resend_in) }"`
Expected:
```
ar تحقق من بريدك الإلكتروني | إعادة الإرسال بعد {{seconds}} ثانية
en Check your email | Resend in {{seconds}}s
```

- [ ] **Step 4: Register the new auth endpoints in `src/API/axios.js`**

Replace the `AUTH_ENDPOINTS` array:
```js
const AUTH_ENDPOINTS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh-token',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/verify-email',
  '/auth/resend-verification',
];
```

- [ ] **Step 5: Commit (frontend repo)**

```bash
cd ../tourism-website
git add src/Translate/ar.json src/Translate/en.json src/API/axios.js
git commit -m "feat(auth): OTP translations and auth endpoint list"
```

---

### Task 9: `VerifyEmail` page, route, and Register redirect

**Files:**
- Create: `../tourism-website/src/pages/Auth/VerifyEmail.jsx`
- Modify: `../tourism-website/src/App.jsx`
- Modify: `../tourism-website/src/pages/Auth/Register.jsx:93-104`

**Interfaces:**
- Consumes: `POST /auth/verify-email`, `POST /auth/resend-verification` (Task 6), i18n keys (Task 8), `useApp().setUser`, `AuthLayout`.
- Produces: route `/verify-email`; accepts `location.state = { email, autoResend?: boolean }` or `?email=`.

- [ ] **Step 1: Create the page**

Create `src/pages/Auth/VerifyEmail.jsx`:
```jsx
import { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation, Link as RouterLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApp } from '../../context/AppContext'
import api from '../../API/axios'
import AuthLayout from '../../components/Ui/AuthLayout'
import {
  Box, Typography, TextField, Button, Stack, Alert, CircularProgress, Fade
} from '@mui/material'
import {
  MarkEmailRead as MarkEmailReadIcon,
  Shield as ShieldIcon,
  Explore as ExploreIcon,
  SupportAgent as SupportIcon
} from '@mui/icons-material'

const RESEND_SECONDS = 60

export default function VerifyEmail() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { setUser } = useApp()

  const email = location.state?.email || new URLSearchParams(location.search).get('email') || ''

  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [error, setError] = useState(null)
  const [info, setInfo] = useState(null)
  const [alreadyVerified, setAlreadyVerified] = useState(false)
  const [cooldown, setCooldown] = useState(RESEND_SECONDS)
  const autoResent = useRef(false)

  // عدّاد إعادة الإرسال
  useEffect(() => {
    if (cooldown <= 0) return undefined
    const id = setTimeout(() => setCooldown((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [cooldown])

  const resend = async () => {
    setError(null)
    setInfo(null)
    setResending(true)
    try {
      await api.post('/auth/resend-verification', { email })
      setInfo(t('auth.otp_sent'))
      setCooldown(RESEND_SECONDS)
    } catch (err) {
      setError(err.response?.data?.message || t('auth.otp_resend_failed'))
    } finally {
      setResending(false)
    }
  }

  // القادم من صفحة الدخول لا يملك رمزاً بعد → نرسل واحداً تلقائياً (مرة واحدة)
  useEffect(() => {
    if (email && location.state?.autoResend && !autoResent.current) {
      autoResent.current = true
      resend()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    if (!/^\d{6}$/.test(code)) {
      setError(t('auth.otp_invalid'))
      return
    }
    setLoading(true)
    try {
      const { data } = await api.post('/auth/verify-email', { email, code })
      const auth = data.data
      localStorage.setItem('accessToken', auth.access_token)
      localStorage.setItem('refreshToken', auth.refresh_token)
      setUser(auth.user)
      navigate('/', { replace: true })
    } catch (err) {
      const message = err.response?.data?.message
      if (message === 'Email already verified') {
        setAlreadyVerified(true)
      } else {
        setError(message || t('auth.otp_invalid'))
      }
    } finally {
      setLoading(false)
    }
  }

  const features = [
    { icon: <ShieldIcon sx={{ fontSize: 24 }} />, title: t('login.feature_2_title'), desc: t('login.feature_2_desc') },
    { icon: <ExploreIcon sx={{ fontSize: 24 }} />, title: t('login.feature_1_title'), desc: t('login.feature_1_desc') },
    { icon: <SupportIcon sx={{ fontSize: 24 }} />, title: t('login.feature_3_title'), desc: t('login.feature_3_desc') },
  ]

  return (
    <AuthLayout title={t('auth.otp_title')} subtitle={t('auth.otp_subtitle')} features={features}>
      <Box sx={{ textAlign: { xs: 'center', md: 'start' }, mb: 3 }}>
        <Box sx={{
          width: 50, height: 50,
          background: 'linear-gradient(135deg, #0a2540 0%, #3397b8 100%)',
          borderRadius: 2,
          display: { xs: 'flex', md: 'none' },
          alignItems: 'center', justifyContent: 'center',
          mb: 2, mx: 'auto',
          boxShadow: '0 8px 24px rgba(51, 151, 184, 0.3)',
        }}>
          <MarkEmailReadIcon sx={{ fontSize: 26, color: 'white' }} />
        </Box>
        <Typography variant="h3" fontWeight="800" color="#0f172a" gutterBottom sx={{
          fontSize: { xs: '1.6rem', sm: '1.9rem', md: '2rem', lg: '2.2rem' }
        }}>
          {t('auth.otp_title')}
        </Typography>
        <Typography variant="body1" color="text.secondary">
          {t('auth.otp_subtitle')} <strong>{email}</strong>
        </Typography>
      </Box>

      {!email && (
        <Alert severity="warning" sx={{ mb: 2, borderRadius: 2 }}
          action={<Button component={RouterLink} to="/register" color="inherit" size="small">{t('auth.createAccount')}</Button>}>
          {t('auth.otp_no_email')}
        </Alert>
      )}

      {alreadyVerified && (
        <Alert severity="success" sx={{ mb: 2, borderRadius: 2 }}
          action={<Button component={RouterLink} to="/login" color="inherit" size="small">{t('auth.go_to_login')}</Button>}>
          {t('auth.already_verified')}
        </Alert>
      )}

      {error && (
        <Fade in={true}><Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert></Fade>
      )}
      {info && (
        <Fade in={true}><Alert severity="success" sx={{ mb: 2, borderRadius: 2 }}>{info}</Alert></Fade>
      )}

      <Box component="form" onSubmit={handleSubmit} sx={{ flex: 1 }}>
        <TextField
          fullWidth
          label={t('auth.otp_code')}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="000000"
          autoFocus
          disabled={!email || alreadyVerified}
          slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 6, style: { textAlign: 'center', letterSpacing: 8, fontSize: '1.4rem', fontWeight: 700 } } }}
          sx={{ mb: 2.5, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
        />

        <Button
          type="submit"
          fullWidth
          variant="contained"
          size="large"
          disabled={loading || !email || alreadyVerified || code.length !== 6}
          startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <MarkEmailReadIcon />}
          sx={{
            py: 1.8, fontWeight: 700, fontSize: '1.05rem', borderRadius: 2, textTransform: 'none', mb: 2,
            background: 'linear-gradient(135deg, #0a2540 0%, #3397b8 100%)',
            boxShadow: '0 6px 20px rgba(51, 151, 184, 0.35)',
            '&:hover': { background: 'linear-gradient(135deg, #1e3a5f 0%, #217490 100%)' },
          }}
        >
          {loading ? t('auth.otp_verifying') : t('auth.otp_verify')}
        </Button>

        <Stack direction="row" justifyContent="center">
          <Button
            variant="text"
            disabled={cooldown > 0 || resending || !email || alreadyVerified}
            onClick={resend}
            sx={{ textTransform: 'none', fontWeight: 600 }}
          >
            {resending
              ? t('auth.otp_verifying')
              : cooldown > 0
                ? t('auth.otp_resend_in', { seconds: cooldown })
                : t('auth.otp_resend')}
          </Button>
        </Stack>
      </Box>
    </AuthLayout>
  )
}
```

- [ ] **Step 2: Add the route in `src/App.jsx`**

Add the import after `import ForgotPassword from './pages/Auth/ForgotPassword';`:
```jsx
import VerifyEmail from './pages/Auth/VerifyEmail';
```
Add after `<Route path="forgot-password" element={<ForgotPassword />} />`:
```jsx
        <Route path="verify-email" element={<VerifyEmail />} />
```

- [ ] **Step 3: Redirect from `Register.jsx`**

Replace
```jsx
      const { data } = await api.post('/auth/register', payload)
      if (data.token && data.user) {
        localStorage.setItem('token', data.token)
        setUser(data.user)
        setSuccess(true)
        setTimeout(() => navigate('/'), 1500)
      } else {
        setSuccess(true)
        setTimeout(() => navigate('/login'), 2000)
      }
```
with
```jsx
      const { data } = await api.post('/auth/register', payload)
      setSuccess(true)
      // الحساب أُنشئ لكنه غير مفعّل بعد → صفحة إدخال رمز التحقق
      navigate('/verify-email', { state: { email: data.data?.email || formData.email } })
```
Then remove the now-unused `setUser` import line `const { setUser } = useApp()` and the `import { useApp } from '../../context/AppContext'` line if `useApp` is no longer referenced in the file.

- [ ] **Step 4: Verify in the browser**

Run backend (`npm run dev`, `EMAIL_DRIVER=log`) and frontend (`npm run dev`). Open `http://localhost:3000/register`, register a new email.
Expected: redirected to `/verify-email` showing the email; backend console shows the code; entering a wrong code shows the red alert; entering the right code lands on the home page logged in (navbar shows the user). Refreshing keeps you logged in. The resend button is disabled with a 60-s countdown, then works and logs a new code.
Run: `npm run lint`
Expected: no errors in the new/changed files.

- [ ] **Step 5: Commit (frontend repo)**

```bash
git add src/pages/Auth/VerifyEmail.jsx src/App.jsx src/pages/Auth/Register.jsx
git commit -m "feat(auth): email verification page and post-register redirect"
```

---

### Task 10: Login handles `EMAIL_NOT_VERIFIED`

**Files:**
- Modify: `../tourism-website/src/pages/Auth/Login.jsx:36,66-72,113-117`

- [ ] **Step 1: Add state**

After `const [apiError, setApiError] = useState(null)` add:
```jsx
  const [unverifiedEmail, setUnverifiedEmail] = useState(null)
```

- [ ] **Step 2: Branch in the catch block**

Replace
```jsx
    } catch (err) {
      console.error('خطأ في تسجيل الدخول:', err)
      const errorMsg = err.response?.data?.message || t('auth.invalidCredentials') || 'بيانات الدخول غير صحيحة'
      setApiError(errorMsg)
    } finally {
```
with
```jsx
    } catch (err) {
      console.error('خطأ في تسجيل الدخول:', err)
      if (err.response?.data?.code === 'EMAIL_NOT_VERIFIED') {
        setUnverifiedEmail(loginData.email)
        setApiError(null)
        return
      }
      const errorMsg = err.response?.data?.message || t('auth.invalidCredentials') || 'بيانات الدخول غير صحيحة'
      setApiError(errorMsg)
    } finally {
```
Also, at the top of `handleLogin` right after `setApiError(null)`, add `setUnverifiedEmail(null)`.

- [ ] **Step 3: Render the alert**

Directly before `{apiError && (` add:
```jsx
      {unverifiedEmail && (
        <Fade in={true}>
          <Alert
            severity="warning"
            sx={{ mb: 2, borderRadius: 2 }}
            action={
              <Button color="inherit" size="small" sx={{ fontWeight: 700 }}
                onClick={() => navigate('/verify-email', { state: { email: unverifiedEmail, autoResend: true } })}>
                {t('auth.verify_now')}
              </Button>
            }
          >
            {t('auth.email_not_verified')}
          </Alert>
        </Fade>
      )}
```

- [ ] **Step 4: Verify in the browser**

Register a new email but do **not** verify; go to `/login` and log in with it.
Expected: the warning alert with "تحقق الآن"; clicking it opens `/verify-email`, a fresh code is logged automatically, and verifying logs you in.

- [ ] **Step 5: Commit (frontend repo)**

```bash
git add src/pages/Auth/Login.jsx
git commit -m "feat(auth): prompt unverified users to verify from the login page"
```

---

### Task 11: ForgotPassword uses `/auth/reset-password` and can resend

**Files:**
- Modify: `../tourism-website/src/pages/Auth/ForgotPassword.jsx:82-115,243-248`

- [ ] **Step 1: Switch the reset endpoint**

Replace
```jsx
      // ✅ Endpoint: تأكد من هذا المسار في ملف axios الخاص بك
      await api.post('/auth/change-password', {
        email: formData.email,
        code: formData.code,
        password: formData.password,
        password_confirmation: formData.confirmPassword
      })
```
with
```jsx
      await api.post('/auth/reset-password', {
        email: formData.email,
        code: formData.code,
        password: formData.password
      })
```

- [ ] **Step 2: Add resend state, countdown and handler**

After `const [apiError, setApiError] = useState(null)` add:
```jsx
  const [resendCooldown, setResendCooldown] = useState(0)
  const [resending, setResending] = useState(false)

  useEffect(() => {
    if (resendCooldown <= 0) return undefined
    const id = setTimeout(() => setResendCooldown((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [resendCooldown])

  const handleResend = async () => {
    setApiError(null)
    setResending(true)
    try {
      await api.post('/auth/forgot-password', { email: formData.email })
      setResendCooldown(60)
    } catch (err) {
      setApiError(err.response?.data?.message || t('login.send_failed'))
    } finally {
      setResending(false)
    }
  }
```
Change the first import line to `import { useState, useEffect } from 'react'`.
In `handleSendCode`, after `setStep(2)` add `setResendCooldown(60)`.

- [ ] **Step 3: Add the resend button under the info alert (step 2)**

Replace
```jsx
            <Alert severity="info" sx={{ mb: 3, borderRadius: 2 }}>
              {t('login.code_sent_to')} <strong>{formData.email}</strong>
            </Alert>
```
with
```jsx
            <Alert
              severity="info"
              sx={{ mb: 3, borderRadius: 2 }}
              action={
                <Button color="inherit" size="small" disabled={resendCooldown > 0 || resending} onClick={handleResend} sx={{ textTransform: 'none', fontWeight: 700 }}>
                  {resendCooldown > 0 ? t('auth.otp_resend_in', { seconds: resendCooldown }) : t('auth.otp_resend')}
                </Button>
              }
            >
              {t('login.code_sent_to')} <strong>{formData.email}</strong>
            </Alert>
```

- [ ] **Step 4: Verify in the browser**

Open `/forgot-password`, enter a verified user's email (e.g. `customer@tourism.sy`).
Expected: step 2 appears, the backend console logs a `reset_password` code, the resend button counts down from 60. Enter the code + a new password → step 3 success → redirected to login → the new password works and the old one fails.
Run: `npm run lint` — no new errors.

- [ ] **Step 5: Commit (frontend repo)**

```bash
git add src/pages/Auth/ForgotPassword.jsx
git commit -m "feat(auth): wire forgot-password flow to OTP reset endpoint with resend"
```

---

### Task 12: Gmail SMTP end-to-end check

**Files:** none (configuration only)

- [ ] **Step 1: Create a Gmail App Password**

In the Google account: Security → 2-Step Verification (must be ON) → App passwords → create one named "Tourism". Copy the 16-character password.

- [ ] **Step 2: Configure `.env`**

```
EMAIL_DRIVER=smtp
SMTP_USER=<your gmail address>
SMTP_PASS=<16 chars, no spaces>
MAIL_FROM="Tourism Office <your gmail address>"
```
Restart the backend.

- [ ] **Step 3: Send a real code**

Register with an inbox you control via the frontend.
Expected: backend log `[email:smtp] sent to=… id=<…@gmail.com>`; the email arrives (check spam once) with the Arabic template and a 6-digit code; verification logs you in.

- [ ] **Step 4: Record the manual checklist result in the plan**

Tick these when observed: ☐ register→verify→logged in ☐ login-before-verify 403 ☐ forgot→reset→login ☐ resend twice within 60 s → 429 ☐ 5 wrong codes → 400 even with the right code afterwards.
