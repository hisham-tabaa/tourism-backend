# Part 2 — SamaPay Completion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the existing SamaPay redirect-and-callback payment flow correct against the Merchant Kit test environment, close the IDOR on payment status, notify customers on callback, run the timeout sweeper, and make the result page reliable — testable end-to-end through ngrok.

**Architecture:** Backend gains a pure `src/utils/samapay.js` (date/amount formatting), the payment service builds the exact Merchant Kit field set and calls the notification service after commit, `app.js` trusts the proxy and schedules `checkTimeouts`. Frontend drops the external IP lookup and gives `PaymentResult` a third "pending" state with short polling.

**Tech Stack:** Node 24, Express 4, Sequelize 6, `node --test`; React 19, MUI, axios, i18next; ngrok for local callback testing.

**Spec:** `docs/superpowers/specs/2026-09-09-otp-payment-docker-design.md` (Part 2). Field reference: `C:\Users\Lenovo\Desktop\Merchant Integration.postman_collection.json`.

## Global Constraints

- Merchant Kit test endpoint: `https://ecomtst.samapay.sy:8080/ss-ecom-merchant-kit/buyForm/completeTransaction`; fields exactly: `pspId, mpiId, cardAcceptor, merchantKitId, mcc, authenticationToken, currency, language, countryCode, transactionTypeIndicator, callBackUrl, redirectBackUrl, transactionReference, dateTimeBuyer, dateTimeSIC, transactionAmount, cardHolderPhoneNumber, cardHolderIPAddress, cardHolderMailAddress`.
- `countryCode` is `SYP`; `transactionTypeIndicator` is `SS`; dates are `YYYYMMDDHHmmss` in Asia/Damascus (fixed UTC+3 since 2022); amount is a plain decimal string with 2 places.
- Callback payload: `{ idTransaction, transactionStat }`, `S` success / `F` failure. Backend payment statuses: `initiated | pending | success | failed | refunded | timeout`.
- Backend style: CommonJS, 2-space indent, single quotes, semicolons. Frontend style: ESM, no semicolons.
- Run backend commands from `tourism-backend/`, frontend from `../tourism-website/`.

---

## File map

**Backend (create):** `src/utils/samapay.js`, `tests/samapay.utils.test.js`, `README.md`
**Backend (modify):** `src/services/payment.service.js`, `src/controllers/payment.controller.js`, `src/app.js`, `.env.example`
**Frontend (modify):** `src/components/utils/samapay.js`, `src/pages/Payment/PaymentResult.jsx`, `src/Translate/ar.json`, `src/Translate/en.json`

---

### Task 1: Pure SamaPay formatting helpers

**Files:**
- Create: `src/utils/samapay.js`
- Test: `tests/samapay.utils.test.js`

**Interfaces:**
- Produces: `formatSamaPayDate(date: Date): string` (14 digits, Damascus time), `formatAmount(value: number|string): string` (`'250000.00'`).

- [ ] **Step 1: Write the failing test**

Create `tests/samapay.utils.test.js`:
```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { formatSamaPayDate, formatAmount } = require('../src/utils/samapay');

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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test`
Expected: FAIL with `Cannot find module '../src/utils/samapay'`.

- [ ] **Step 3: Implement**

Create `src/utils/samapay.js`:
```js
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

module.exports = { formatSamaPayDate, formatAmount };
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm test`
Expected: all tests pass, including the 4 new ones.

- [ ] **Step 5: Commit**

```bash
git add src/utils/samapay.js tests/samapay.utils.test.js
git commit -m "feat(payments): SamaPay date and amount formatting helpers"
```

---

### Task 2: Payment service — exact Merchant Kit form, notifications, owner check

**Files:**
- Modify: `src/services/payment.service.js`
- Modify: `src/controllers/payment.controller.js`

**Interfaces:**
- Consumes: `formatSamaPayDate`, `formatAmount` (Task 1); `notificationService.notifyPaymentSuccess(userId, bookingRef, amount)` / `notifyPaymentFailed(userId, bookingRef)` (existing).
- Produces: `initiatePayment(bookingId, userId, clientIp)`, `getByTransactionRef(transactionRef, requester)`; `handleCallback` unchanged signature.

- [ ] **Step 1: Update imports in `src/services/payment.service.js`**

Replace the first five lines with:
```js
const { Payment, Booking, User, sequelize } = require('../models');
const { Op } = require('sequelize');
const ApiError = require('../utils/ApiError');
const { generateTransactionRef, paginate, buildPaginationResponse } = require('../utils/helpers');
const { formatSamaPayDate, formatAmount } = require('../utils/samapay');
const notificationService = require('./notification.service');
const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');
```

- [ ] **Step 2: Rewrite `initiatePayment`**

Replace the whole `initiatePayment` method:
```js
  // Initiate payment - prepare the Merchant Kit form for the browser to POST
  async initiatePayment(bookingId, userId, clientIp = '') {
    const booking = await Booking.findOne({
      where: { id: bookingId, user_id: userId },
      include: [{ model: User }],
    });
    if (!booking) throw ApiError.notFound('Booking not found');
    if (booking.payment_status === 'paid') throw ApiError.badRequest('Booking already paid');
    if (booking.status === 'cancelled') throw ApiError.badRequest('Booking is cancelled');

    const transactionRef = generateTransactionRef();
    const idempotencyKey = uuidv4();

    const payment = await Payment.create({
      booking_id: booking.id,
      user_id: userId,
      transaction_ref: transactionRef,
      idempotency_key: idempotencyKey,
      amount: booking.total_price,
      currency: booking.currency,
      payment_method: 'samapay',
      status: 'initiated',
      metadata: {
        booking_ref: booking.booking_ref,
        user_email: booking.User?.email,
        user_phone: booking.User?.phone,
      },
    });

    await booking.update({ payment_status: 'pending' });

    const now = formatSamaPayDate(new Date());

    // Field set and names come from SamaPay's "Merchant Integration" Postman collection.
    const samaPayData = {
      pspId: process.env.SAMAPAY_PSP_ID,
      mpiId: process.env.SAMAPAY_MPI_ID,
      cardAcceptor: process.env.SAMAPAY_CARD_ACCEPTOR,
      merchantKitId: process.env.SAMAPAY_MERCHANT_KIT_ID,
      mcc: process.env.SAMAPAY_MCC,
      authenticationToken: process.env.SAMAPAY_AUTH_TOKEN,
      currency: booking.currency,
      language: booking.User?.preferred_language || 'ar',
      countryCode: 'SYP',
      transactionTypeIndicator: 'SS',
      callBackUrl: process.env.SAMAPAY_CALLBACK_URL,
      redirectBackUrl: `${process.env.SAMAPAY_REDIRECT_URL}?ref=${transactionRef}`,
      transactionReference: transactionRef,
      dateTimeBuyer: now,
      dateTimeSIC: now,
      transactionAmount: formatAmount(booking.total_price),
      cardHolderPhoneNumber: booking.User?.phone || '',
      cardHolderIPAddress: clientIp || '',
      cardHolderMailAddress: booking.User?.email || '',
    };

    return {
      payment,
      merchantKitUrl: process.env.SAMAPAY_MERCHANT_KIT_URL,
      formData: samaPayData,
    };
  }
```

- [ ] **Step 3: Notify after the callback commits**

In `handleCallback`, replace
```js
      await t.commit();

      return { status: 'OK', message: `Payment ${newStatus}` };
```
with
```js
      await t.commit();

      // Fire-and-forget: a notification failure must never fail the gateway callback.
      if (booking) {
        const notify = newStatus === 'success'
          ? notificationService.notifyPaymentSuccess(booking.user_id, booking.booking_ref, payment.amount)
          : notificationService.notifyPaymentFailed(booking.user_id, booking.booking_ref);
        notify.catch((err) => logger.error('Payment notification failed', { transactionRef: idTransaction, err }));
      }

      return { status: 'OK', message: `Payment ${newStatus}` };
```

- [ ] **Step 4: Restrict status lookup to the owner**

Replace `getByTransactionRef`:
```js
  // Get payment status by transaction ref. Customers only see their own payments;
  // a foreign ref returns 404 so existence is not leaked.
  async getByTransactionRef(transactionRef, requester) {
    const payment = await Payment.findOne({
      where: { transaction_ref: transactionRef },
      include: [{ model: Booking }],
    });
    if (!payment) throw ApiError.notFound('Payment not found');
    if (requester?.role === 'customer' && payment.user_id !== requester.id) {
      throw ApiError.notFound('Payment not found');
    }
    return payment;
  }
```

- [ ] **Step 5: Tidy `checkTimeouts`**

Replace `created_at: { [require('sequelize').Op.lt]: timeoutThreshold },` with `created_at: { [Op.lt]: timeoutThreshold },`.

- [ ] **Step 6: Pass request context from the controller**

In `src/controllers/payment.controller.js`:
- In `initiate`, change the service call to `paymentService.initiatePayment(req.params.bookingId, req.user.id, req.ip)`.
- In `getStatus`, change to `paymentService.getByTransactionRef(req.params.transactionRef, req.user)`.

- [ ] **Step 7: Verify with Postman / curl**

Start `npm run dev`. Log in as `customer@tourism.sy`, create a booking (Postman "Create Booking (Trip)"), then:
```bash
curl -s -X POST http://localhost:5000/api/payments/initiate/<bookingId> -H "Authorization: Bearer <token>"
```
Expected `data.form_data` has exactly the 19 fields listed in Global Constraints, `countryCode: "SYP"`, `transactionTypeIndicator: "SS"`, `dateTimeBuyer` = 14 digits, `transactionAmount` like `"250000.00"`, `cardHolderIPAddress` = `"::1"` or `"127.0.0.1"`.
Then simulate the callback:
```bash
curl -s -X POST http://localhost:5000/api/payments/samapay/callback -H 'Content-Type: application/json' -d '{"idTransaction":"<transaction_ref>","transactionStat":"S"}'
```
Expected: `{"status":"OK","message":"Payment success"}`; `GET /api/notifications` as the customer shows a `payment_success` notification; repeating the callback returns `Already processed`.
Log in as a **different** customer and call `GET /api/payments/status/<transaction_ref>`.
Expected: 404 `Payment not found`; the owner gets 200.

- [ ] **Step 8: Commit**

```bash
git add src/services/payment.service.js src/controllers/payment.controller.js
git commit -m "feat(payments): exact Merchant Kit form, callback notifications, owner-only status"
```

---

### Task 3: Trust proxy + timeout sweeper + env + README

**Files:**
- Modify: `src/app.js`
- Modify: `.env.example`
- Create: `README.md`

- [ ] **Step 1: Trust the proxy**

In `src/app.js`, directly after `const app = express();` add:
```js
// Behind ngrok / a PaaS load balancer the real client IP arrives in X-Forwarded-For.
app.set('trust proxy', 1);
```

- [ ] **Step 2: Schedule `checkTimeouts`**

Add the import after `const notificationService = require('./services/notification.service');`:
```js
const paymentService = require('./services/payment.service');
```
Inside `startServer`, replace
```js
    server.listen(PORT, () => {
      logger.info(`Server running on port ${PORT}`);
      logger.info(`Environment: ${process.env.NODE_ENV}`);
    });
```
with
```js
    server.listen(PORT, () => {
      logger.info(`Server running on port ${PORT}`);
      logger.info(`Environment: ${process.env.NODE_ENV}`);
    });

    // Sweep payments stuck in "initiated" (no callback within 10 min). 0 disables.
    const timeoutCheckMs = parseInt(process.env.PAYMENT_TIMEOUT_CHECK_MS ?? '300000', 10);
    if (timeoutCheckMs > 0) {
      setInterval(() => {
        paymentService.checkTimeouts().catch((err) => logger.error('checkTimeouts failed', err));
      }, timeoutCheckMs).unref();
      logger.info(`Payment timeout sweeper every ${timeoutCheckMs} ms`);
    }
```

- [ ] **Step 3: Replace the SamaPay block in `.env.example`**

Replace everything from `# SamaPay` through `SAMAPAY_ALLOWED_IPS=` with:
```
# SamaPay Merchant Kit — TEST environment values from SamaPay's "Merchant Integration" Postman collection.
# Replace with production values from SamaPay when going live.
SAMAPAY_MERCHANT_KIT_URL=https://ecomtst.samapay.sy:8080/ss-ecom-merchant-kit/buyForm/completeTransaction
SAMAPAY_PSP_ID=PSP_001
SAMAPAY_MPI_ID=mpi-test
SAMAPAY_CARD_ACCEPTOR=99000721
SAMAPAY_MERCHANT_KIT_ID=mki-test
SAMAPAY_MCC=3505
SAMAPAY_AUTH_TOKEN=34ED87AB7BF9DEE5E0650250568EE9ED
# Must be reachable by SamaPay over HTTPS (ngrok locally, the platform URL in production)
SAMAPAY_CALLBACK_URL=https://your-ngrok-or-public-host/api/payments/samapay/callback
# Where the customer's browser lands afterwards (the frontend)
SAMAPAY_REDIRECT_URL=http://localhost:3000/payment/result
# Comma-separated callback source IPs; empty = accept any (test only)
SAMAPAY_ALLOWED_IPS=
# How often to mark stale "initiated" payments as timeout (ms). 0 disables.
PAYMENT_TIMEOUT_CHECK_MS=300000
```

- [ ] **Step 4: Create `README.md`**

````markdown
# Tourism Office Management System — Backend

Node.js + Express + Sequelize (MySQL) REST API. See `docs/` for the full technical documentation and `Tourism_System_API.postman_collection.json` for every endpoint.

## Run locally

```bash
npm install
cp .env.example .env      # fill in DB, JWT, SMTP and SamaPay values
npm run seed              # creates the schema + admin/employee/customer accounts
npm run dev               # http://localhost:5000/api/health
npm test                  # unit tests (node --test)
```

Seeded accounts: `admin@tourism.sy / Admin@123456`, `employee@tourism.sy / Employee@123`, `customer@tourism.sy / Customer@123`.

## Email (OTP)

`EMAIL_DRIVER=log` prints verification codes to the console. For real mail set `EMAIL_DRIVER=smtp` with a Gmail **App Password** (Google account → Security → 2-Step Verification → App passwords) in `SMTP_USER` / `SMTP_PASS`.

## Testing SamaPay locally with ngrok

SamaPay must reach your callback URL over HTTPS, so expose the backend:

1. `ngrok http 5000` and copy the `https://xxxx.ngrok-free.app` URL.
2. In `.env` set `SAMAPAY_CALLBACK_URL=https://xxxx.ngrok-free.app/api/payments/samapay/callback` and keep `SAMAPAY_REDIRECT_URL=http://localhost:3000/payment/result` (the redirect happens in your own browser, so localhost is fine).
3. Restart the backend (`npm run dev`), start the frontend (`npm run dev` in `../tourism-website`).
4. Book a trip, click pay, complete the payment on the SamaPay test page, and you land on `/payment/result`.
5. `logs/combined.log` shows `SamaPay callback received` followed by the payment status update; `GET /api/notifications` shows the `payment_success` / `payment_failed` notification.

Every ngrok restart gives a new URL — update `SAMAPAY_CALLBACK_URL` and restart the backend.

## Docker

See `DEPLOY.md` (local `docker compose up --build` and managed-platform deployment).
````

- [ ] **Step 5: Verify**

Run `npm run dev`.
Expected log lines: `Payment timeout sweeper every 300000 ms`. Set `PAYMENT_TIMEOUT_CHECK_MS=0` temporarily → the line disappears.
Create a payment via initiate, wait, then run `node -e "require('dotenv').config();require('./src/services/payment.service').checkTimeouts().then(n=>{console.log('timed out',n);process.exit(0)})"` after editing that payment's `created_at` to 15 minutes ago in MySQL (`UPDATE payments SET created_at = NOW() - INTERVAL 15 MINUTE WHERE status='initiated';`).
Expected: `timed out 1`, the payment row status is `timeout`, its booking `payment_status` is `failed`.

- [ ] **Step 6: Commit**

```bash
git add src/app.js .env.example README.md
git commit -m "feat(payments): trust proxy, timeout sweeper, real SamaPay test config, README"
```

---

### Task 4: Frontend — drop external IP lookup

**Files:**
- Modify: `../tourism-website/src/components/utils/samapay.js`

- [ ] **Step 1: Remove `getClientIP`**

Delete the whole `getClientIP` function (the block starting with `/**\n * الحصول على عنوان IP الخاص بالمستخدم (تقريبي)` through its closing `}`).

- [ ] **Step 2: Use the backend-provided IP**

In `submitToSamaPay`, replace
```js
  const now = formatSamaPayDate()
  const clientIP = form_data.cardHolderIPAddress || await getClientIP()
  const normalizedFormData = {
    ...form_data,
    countryCode: form_data.countryCode || 'SYP',
    transactionTypeIndicator: form_data.transactionTypeIndicator || 'SS',
    dateTimeBuyer: form_data.dateTimeBuyer || now,
    dateTimeSIC: form_data.dateTimeSIC || now,
    cardHolderIPAddress: clientIP || '0.0.0.0',
  }
```
with
```js
  // الـ Backend يرسل كل الحقول جاهزة؛ القيم التالية احتياط فقط إن غاب حقل
  const now = formatSamaPayDate()
  const normalizedFormData = {
    ...form_data,
    countryCode: form_data.countryCode || 'SYP',
    transactionTypeIndicator: form_data.transactionTypeIndicator || 'SS',
    dateTimeBuyer: form_data.dateTimeBuyer || now,
    dateTimeSIC: form_data.dateTimeSIC || now,
    cardHolderIPAddress: form_data.cardHolderIPAddress || '0.0.0.0',
  }
```

- [ ] **Step 3: Verify**

Run `npm run lint` in `tourism-website`.
Expected: no `getClientIP` references remain (`grep -rn getClientIP src` prints nothing).

- [ ] **Step 4: Commit (frontend repo)**

```bash
git add src/components/utils/samapay.js
git commit -m "fix(payments): use backend-provided client IP instead of external lookup"
```

---

### Task 5: Frontend — `PaymentResult` with pending state and polling

**Files:**
- Modify: `../tourism-website/src/Translate/ar.json` (payments block)
- Modify: `../tourism-website/src/Translate/en.json` (payments block)
- Modify: `../tourism-website/src/pages/Payment/PaymentResult.jsx` (replace the logic + add pending screen)

**Interfaces:**
- Consumes: `GET /payments/status/:ref` → `data.data = { status, amount, currency, booking_id, Booking: { booking_ref } }` (Task 2).

- [ ] **Step 1: Translations**

In `ar.json` replace
```
    "processingPayment": "جاري معالجة الدفع..."
  },
```
with
```
    "processingPayment": "جاري معالجة الدفع...",
    "pending_title": "بانتظار تأكيد البوابة",
    "pending_desc": "وصلتنا عودتك من بوابة الدفع ولم يصل تأكيد البوابة بعد. عادةً يستغرق ثوانٍ قليلة.",
    "check_again": "تحقق مرة أخرى"
  },
```
In `en.json` replace
```
    "processingPayment": "Processing payment..."
  },
```
with
```
    "processingPayment": "Processing payment...",
    "pending_title": "Waiting for the gateway to confirm",
    "pending_desc": "You are back from the payment gateway but its confirmation has not arrived yet. This usually takes a few seconds.",
    "check_again": "Check again"
  },
```

- [ ] **Step 2: Replace the top of `PaymentResult.jsx` (imports through the `if (loading)` block)**

Replace everything from the first line through the end of the `if (loading) { … }` block with:
```jsx
import { useEffect, useState, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { parseSamaPayResult } from '../../components/utils/samapay'
import api from '../../API/axios'
import { BRAND, gradientTextSx, gradientButtonSx } from '../../components/styles/animations'
import AnimatedBackground from '../../components/Ui/AnimatedBackground'
import {
  Container, Box, Typography, Paper, Stack, Button, CircularProgress, Alert
} from '@mui/material'
import {
  CheckCircle as SuccessIcon,
  Cancel as FailIcon,
  HourglassTop as PendingIcon,
  Home as HomeIcon,
  Receipt as ReceiptIcon,
  Refresh as RetryIcon
} from '@mui/icons-material'

const POLL_INTERVAL_MS = 3000
const POLL_MAX_ATTEMPTS = 5

// حالة الـ Backend هي المرجع؛ بيانات الـ URL تُستخدم فقط عند تعذّر الاستعلام
const toScreenStatus = (backendStatus) => {
  if (backendStatus === 'success') return 'success'
  if (backendStatus === 'failed' || backendStatus === 'timeout' || backendStatus === 'refunded') return 'failed'
  return 'pending' // initiated | pending
}

export default function PaymentResult() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [loading, setLoading] = useState(true)
  const [paymentStatus, setPaymentStatus] = useState(null) // 'success' | 'failed' | 'pending' | 'error'
  const [paymentInfo, setPaymentInfo] = useState(null)
  const [attempts, setAttempts] = useState(0)
  const timerRef = useRef(null)

  const fetchStatus = useCallback(async (transactionRef) => {
    const { data } = await api.get(`/payments/status/${transactionRef}`)
    const payment = data.data || data
    setPaymentInfo({
      ref: transactionRef,
      status: payment.status,
      amount: payment.amount,
      currency: payment.currency || 'SYP',
      bookingId: payment.booking_id,
      bookingRef: payment.Booking?.booking_ref,
    })
    return toScreenStatus(payment.status)
  }, [])

  const checkPayment = useCallback(async () => {
    const result = parseSamaPayResult()
    if (!result.transactionRef) {
      setPaymentStatus('error')
      setLoading(false)
      return
    }
    try {
      const status = await fetchStatus(result.transactionRef)
      setPaymentStatus(status)
      setAttempts((n) => n + 1)
    } catch (err) {
      console.error('[PaymentResult] status lookup failed:', err)
      // تعذّر الاستعلام → نعتمد بيانات الـ URL بشكل متحفّظ
      setPaymentStatus(result.isSuccess ? 'pending' : 'failed')
      setPaymentInfo({ ref: result.transactionRef })
    } finally {
      setLoading(false)
    }
  }, [fetchStatus])

  useEffect(() => { checkPayment() }, [checkPayment])

  // إعادة الاستعلام تلقائياً طالما الحالة "بانتظار" (حتى 5 مرات كل 3 ثوانٍ)
  useEffect(() => {
    if (paymentStatus !== 'pending' || attempts >= POLL_MAX_ATTEMPTS) return undefined
    timerRef.current = setTimeout(checkPayment, POLL_INTERVAL_MS)
    return () => clearTimeout(timerRef.current)
  }, [paymentStatus, attempts, checkPayment])

  if (loading) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: BRAND.pageBg }}>
        <Stack spacing={3} sx={{ alignItems: 'center' }}>
          <CircularProgress size={60} sx={{ color: BRAND.primary }} />
          <Typography variant="h6" color="text.secondary">
            {t('payment.checking', 'جاري التحقق من حالة الدفع...')}
          </Typography>
        </Stack>
      </Box>
    )
  }

  const isSuccess = paymentStatus === 'success'
  const isPending = paymentStatus === 'pending' && attempts < POLL_MAX_ATTEMPTS
  const stillPendingAfterPolling = paymentStatus === 'pending' && attempts >= POLL_MAX_ATTEMPTS
```

- [ ] **Step 3: Update the icon, title, description and buttons for the pending state**

Replace the icon `<Box sx={{ width: 100, … }}>…</Box>` block with:
```jsx
          <Box sx={{
            width: 100, height: 100, mx: 'auto', mb: 3,
            borderRadius: '50%',
            background: isSuccess
              ? 'linear-gradient(135deg, #10b981 0%, #34d399 100%)'
              : isPending
                ? 'linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)'
                : 'linear-gradient(135deg, #ef4444 0%, #f87171 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: isSuccess
              ? '0 10px 40px rgba(16,185,129,0.3)'
              : isPending
                ? '0 10px 40px rgba(245,158,11,0.3)'
                : '0 10px 40px rgba(239,68,68,0.3)',
            animation: 'floatIcon 3s ease-in-out infinite',
          }}>
            {isSuccess
              ? <SuccessIcon sx={{ fontSize: 50, color: 'white' }} />
              : isPending
                ? <PendingIcon sx={{ fontSize: 50, color: 'white' }} />
                : <FailIcon sx={{ fontSize: 50, color: 'white' }} />
            }
          </Box>
```
Replace the title `<Typography variant="h4" …>…</Typography>` contents:
```jsx
            {isSuccess
              ? t('payment.success_title', 'تم الدفع بنجاح! 🎉')
              : isPending
                ? t('payments.pending_title')
                : t('payment.failed_title', 'فشلت عملية الدفع')}
```
and its `sx` condition `...(! isSuccess && {` → `...(!isSuccess && !isPending && {`.
Replace the description `<Typography variant="body1" …>` contents:
```jsx
            {isSuccess
              ? t('payment.success_desc', 'شكراً لك! تم تأكيد حجزك ودفعك بنجاح. سيصلك إشعار بالتفاصيل.')
              : isPending
                ? t('payments.pending_desc')
                : t('payment.failed_desc', 'لم تتم عملية الدفع. يمكنك المحاولة مرة أخرى من صفحة حجوزاتي.')}
```
In the `<Alert severity={isSuccess ? 'success' : 'warning'} …>` add, after the amount `Typography`, a booking-ref line:
```jsx
              {paymentInfo.bookingRef && (
                <Typography variant="body2" sx={{ mt: 0.5 }}>
                  <strong>{t('bookings.booking_ref', 'رقم الحجز')}:</strong>{' '}
                  <span style={{ fontFamily: 'monospace', letterSpacing: 1 }}>{paymentInfo.bookingRef}</span>
                </Typography>
              )}
```
In the buttons `<Stack spacing={2}>`, wrap the existing ternary so pending shows a spinner, and "still pending after polling" gets a check-again button. Replace `{isSuccess ? (` with:
```jsx
            {isPending ? (
              <Stack alignItems="center" spacing={1}>
                <CircularProgress size={28} sx={{ color: '#f59e0b' }} />
                <Typography variant="caption" color="text.secondary">{t('payment.checking', 'جاري التحقق من حالة الدفع...')}</Typography>
              </Stack>
            ) : isSuccess ? (
```
and in the failed branch change the first button's `onClick` and label to:
```jsx
                  onClick={() => (stillPendingAfterPolling ? (setAttempts(0), checkPayment()) : navigate('/my-bookings'))}
```
```jsx
                  {stillPendingAfterPolling ? t('payments.check_again') : t('payment.retry', 'المحاولة مرة أخرى')}
```

- [ ] **Step 4: Verify**

Run `npm run lint` (no errors). Then with the backend running:
1. Initiate a payment for a booking (Postman) — do **not** send the callback. Open `http://localhost:3000/payment/result?ref=<transaction_ref>` while logged in as that customer.
   Expected: amber "بانتظار تأكيد البوابة" screen with a spinner; the network tab shows `/payments/status/…` every 3 s, five times, then the red screen with a "تحقق مرة أخرى" button.
2. Send the success callback via Postman, click "تحقق مرة أخرى".
   Expected: green success screen with amount and booking ref.
3. Send a failure callback for a new payment and open its result page.
   Expected: red failed screen immediately.

- [ ] **Step 5: Commit (frontend repo)**

```bash
git add src/pages/Payment/PaymentResult.jsx src/Translate/ar.json src/Translate/en.json
git commit -m "feat(payments): pending state with polling on the payment result page"
```

---

### Task 6: Live round-trip through ngrok

**Files:** none (verification only)

- [ ] **Step 1:** `ngrok http 5000`; set `SAMAPAY_CALLBACK_URL` in `.env` to the ngrok URL + `/api/payments/samapay/callback`; restart the backend.
- [ ] **Step 2:** In the frontend, log in as a customer, book a trip, confirm — the browser POSTs to `ecomtst.samapay.sy` and shows the SamaPay test page.
- [ ] **Step 3:** Complete a successful test payment. Expected: redirect to `/payment/result?ref=…`, success screen (possibly after one pending tick), `logs/combined.log` contains `SamaPay callback received` with `transactionStat: 'S'`, the booking in "حجوزاتي" shows مدفوع/مؤكد, and a `payment_success` notification appears.
- [ ] **Step 4:** Repeat with a declined test card. Expected: failed screen, booking `payment_status: failed`, "ادفع الآن" still available in "حجوزاتي".
- [ ] **Step 5:** Re-send the same callback body with curl. Expected: `Already processed`.
