# Design: Email OTP, SamaPay completion, and Dockerization

**Date:** 2026-09-09
**Repos:** `tourism-backend` (Node/Express/Sequelize/MySQL) and `tourism-website` (React 19 / Vite / MUI), siblings under `project_1/`.
**Status:** Approved by owner (design discussion 2026-09-09).

This spec has three independent parts. They share no code and can be implemented and shipped in any order; the recommended order is **1 → 2 → 3** so Docker packages the finished code.

---

## Part 1 — Email OTP via Gmail (account activation + password reset)

### Goal
New accounts must verify their email with a 6-digit code before they can log in. Users who forget their password reset it with a code sent to their email. Codes are delivered through Gmail SMTP.

### Decisions
- OTP is required at **registration** and for **password reset** only. No OTP on normal login.
- Unverified users **cannot log in** (403). They can request a new code.
- `forgot-password` and `resend-verification` always return 200 with a generic message, whether or not the email exists (no account enumeration).
- Existing seeded users are already `is_verified = true`; nothing changes for them.

### Backend

#### New dependency
- `nodemailer` (runtime).

#### New model `OtpCode` → table `otp_codes`
| column | type | notes |
|---|---|---|
| `id` | INT UNSIGNED PK | |
| `user_id` | INT UNSIGNED, FK → users, NOT NULL | `User.hasMany(OtpCode)` |
| `purpose` | ENUM(`verify_email`, `reset_password`) NOT NULL | |
| `code_hash` | STRING(255) NOT NULL | bcrypt hash of the 6-digit code |
| `expires_at` | DATE NOT NULL | now + 10 minutes |
| `attempts` | INT default 0 | incremented on each wrong code |
| `consumed_at` | DATE null | set when successfully verified |
| `created_at` | DATE | timestamps on, `updatedAt: false` |

Index: `(user_id, purpose)`.

#### New `src/services/email.service.js`
- Builds one nodemailer transport from env at startup:
  `SMTP_HOST` (default `smtp.gmail.com`), `SMTP_PORT` (default `465`, secure when 465), `SMTP_USER`, `SMTP_PASS` (Gmail **App Password**), `MAIL_FROM` (default `"Tourism Office" <SMTP_USER>`).
- `EMAIL_DRIVER=smtp|log` (default `log` when `NODE_ENV !== 'production'`, else `smtp`). In `log` mode nothing is sent; the message subject, recipient and OTP are written via `logger.info`.
- `sendOtp({ to, name, code, purpose, lang })` — picks Arabic or English subject/body from `lang` (`preferred_language`), sends HTML + plain-text. Templates are inline in the service (two purposes × two languages). Returns a promise; callers `await` it so a transport failure surfaces as a 500 to the client (the user needs to know the code did not go out).

#### New `src/services/otp.service.js`
- `issue(user, purpose)`:
  1. If the newest non-consumed code for `(user, purpose)` was created < **60 s** ago → throw `ApiError.tooMany('Please wait before requesting another code')` (429).
  2. Mark all existing non-consumed codes for `(user, purpose)` as consumed (`consumed_at = now`).
  3. Generate a 6-digit code with `crypto.randomInt(0, 1_000_000)` zero-padded.
  4. Store bcrypt hash (cost 10), `expires_at = now + 10 min`.
  5. Return the plain code (only ever returned to the email service / logger).
- `verify(user, purpose, code)`:
  1. Load newest code for `(user, purpose)` where `consumed_at IS NULL`. None → `ApiError.badRequest('Invalid or expired code')`.
  2. Expired, or `attempts >= 5` → same 400 message.
  3. Compare with bcrypt. Mismatch → `attempts += 1`, save, throw the same 400.
  4. Match → set `consumed_at = now`, return true.
- Pure helpers `generateCode()` and `isExpired(record, now)` are exported for unit tests.

#### `src/services/auth.service.js` changes
- `register(data)`: create user with `is_verified: false`; `otp.issue(user,'verify_email')`; `email.sendOtp(...)`; return `{ user }` only — **no tokens**.
- `login(email, password)`: after password check and before issuing tokens, if `!user.is_verified` → throw `new ApiError(403, 'Email not verified', [], 'EMAIL_NOT_VERIFIED')`.
- New `verifyEmail(email, code)`: find user by email (not found → generic 400 'Invalid or expired code'); if already verified → 400 'Email already verified' (never issue tokens without a valid code); `otp.verify(user,'verify_email',code)`; set `is_verified = true`; issue access + refresh tokens exactly as `login` does; return `{ user, accessToken, refreshToken }`.
- New `resendVerification(email)`: if user exists and not verified → `otp.issue` + `email.sendOtp`. Always resolve (controller returns 200 generic). 429 from `issue` is allowed to propagate.
- New `forgotPassword(email)`: if user exists → `otp.issue(user,'reset_password')` + `email.sendOtp`. Always resolve (200 generic). 429 propagates.
- New `resetPassword(email, code, newPassword)`: find user (404 → generic 400); `otp.verify(user,'reset_password',code)`; `user.password = newPassword; user.refresh_token = null; user.failed_login_attempts = 0; user.locked_until = null; await user.save()` (the existing `beforeUpdate` hook hashes it).

#### `ApiError` / `errorHandler`
- `ApiError` constructor gains an optional 4th arg `code` (string). `errorHandler` includes `code` in the JSON body when present. Nothing else changes.

#### Routes (`src/routes/auth.routes.js`) — all public
| method | path | body (Joi) | controller |
|---|---|---|---|
| POST | `/api/auth/verify-email` | `{ email, code: 6 digits }` | `verifyEmail` → 200, same body shape as login |
| POST | `/api/auth/resend-verification` | `{ email }` | → 200 `{ success, message }` |
| POST | `/api/auth/forgot-password` | `{ email }` | → 200 `{ success, message }` |
| POST | `/api/auth/reset-password` | `{ email, code, password (8–128) }` | → 200 `{ success, message }` |

`register` response becomes 201 `{ success, message: 'Verification code sent', data: { email, requires_verification: true } }`.

In `app.js` the strict `authLimiter` (20 / 15 min) is applied to the four new paths as well.

#### Env additions (`.env.example`)
```
EMAIL_DRIVER=log
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your@gmail.com
SMTP_PASS=your_16_char_app_password
MAIL_FROM="Tourism Office <your@gmail.com>"
```

#### Postman
Add the four requests to the `Auth` folder of `Tourism_System_API.postman_collection.json`.

### Frontend

- **New page `src/pages/Auth/VerifyEmail.jsx`**, route `/verify-email`. Reads `email` from `location.state?.email` or `?email=`. Shows the email, a 6-digit input, a submit button, and a "resend" button with a 60-second countdown. On submit → `POST /auth/verify-email`; on success store `accessToken` / `refreshToken` in `localStorage` (same keys Login uses), `setUser(data.data.user)`, `navigate('/')`. Uses `AuthLayout` like the other auth pages.
- **`Register.jsx`**: on 201 → `navigate('/verify-email', { state: { email } })`. Remove the dead `data.token` branch.
- **`Login.jsx`**: on error with `err.response?.data?.code === 'EMAIL_NOT_VERIFIED'` → show an alert with a button "تحقق من بريدك" that navigates to `/verify-email` with the typed email (VerifyEmail auto-calls resend on mount when arriving from Login, guarded so it runs once).
- **`ForgotPassword.jsx`**: step 2 posts to `/auth/reset-password` with `{ email, code, password }` (drop `password_confirmation`). Add a resend button reusing the same 60-s countdown. Step 1 stays on `/auth/forgot-password`.
- **`src/API/axios.js`**: add `/auth/reset-password` and `/auth/resend-verification` to `AUTH_ENDPOINTS`.
- **i18n**: new keys under `auth` in `ar.json` and `en.json`: `otp_title`, `otp_subtitle`, `otp_code`, `otp_verify`, `otp_resend`, `otp_resend_in`, `otp_sent`, `otp_invalid`, `email_not_verified`, `verify_now`.

### Error handling summary
| situation | HTTP | body |
|---|---|---|
| wrong/expired/over-attempted code | 400 | `Invalid or expired code` |
| resend within 60 s | 429 | `Please wait before requesting another code` |
| login unverified | 403 | `Email not verified`, `code: EMAIL_NOT_VERIFIED` |
| SMTP failure on register/forgot | 500 | generic; logged with stack |

### Tests (`node --test`, no new dev deps)
- `tests/otp.helpers.test.js`: `generateCode()` is 6 digits / zero-padded; `isExpired()` boundary.
- Manual end-to-end with `EMAIL_DRIVER=log`: register → read code from console → verify → logged in; login before verify → 403; forgot → reset → login with new password; resend twice within 60 s → 429; 5 wrong codes → 400 even with the right code afterwards.

---

## Part 2 — SamaPay completion (live gateway, tested through ngrok)

### Goal
Make the existing redirect-and-callback flow correct against SamaPay's Merchant Kit test environment, close the security gaps, and make the result page reliable.

### Source of truth
`C:\Users\Lenovo\Desktop\Merchant Integration.postman_collection.json` — the form POST to `https://ecomtst.samapay.sy:8080/ss-ecom-merchant-kit/buyForm/completeTransaction`. Callback payload is `{ idTransaction, transactionStat }` with `S` = success, `F` = failure (as already documented in `docs/05_SamaPay_Payment_Integration.docx`). `authenticationToken` is a **static per-merchant value**, not computed.

### Backend

#### `app.js`
- `app.set('trust proxy', 1)` before any middleware, so `req.ip` is the client IP behind ngrok / Railway (needed by the rate limiter, the callback IP whitelist, and `cardHolderIPAddress`).
- After `server.listen`, start `setInterval(() => paymentService.checkTimeouts().catch(logger.error), PAYMENT_TIMEOUT_CHECK_MS)` with `PAYMENT_TIMEOUT_CHECK_MS` default `300000` (5 min); `0` disables (used by tests).

#### `.env.example` (replace the SamaPay block)
```
SAMAPAY_MERCHANT_KIT_URL=https://ecomtst.samapay.sy:8080/ss-ecom-merchant-kit/buyForm/completeTransaction
SAMAPAY_PSP_ID=PSP_001
SAMAPAY_MPI_ID=mpi-test
SAMAPAY_CARD_ACCEPTOR=99000721
SAMAPAY_MERCHANT_KIT_ID=mki-test
SAMAPAY_MCC=3505
SAMAPAY_AUTH_TOKEN=34ED87AB7BF9DEE5E0650250568EE9ED
SAMAPAY_CALLBACK_URL=https://<your-ngrok-or-public-host>/api/payments/samapay/callback
SAMAPAY_REDIRECT_URL=http://localhost:3000/payment/result
SAMAPAY_ALLOWED_IPS=
PAYMENT_TIMEOUT_CHECK_MS=300000
```

#### `src/services/payment.service.js`
- `initiatePayment(bookingId, userId, clientIp)`:
  - Reject with 400 if `booking.status === 'cancelled'` (in addition to the existing "already paid" check).
  - Build `formData` with the exact Merchant Kit field set:
    `pspId, mpiId, cardAcceptor, merchantKitId, mcc, authenticationToken` (env), `currency` (booking), `language` (`user.preferred_language || 'ar'`), **`countryCode: 'SYP'`** (was `SYR`), **`transactionTypeIndicator: 'SS'`** (new), `callBackUrl`, `redirectBackUrl` (`${SAMAPAY_REDIRECT_URL}?ref=${transactionRef}`), `transactionReference`, **`dateTimeBuyer` and `dateTimeSIC`** (new, `formatSamaPayDate(new Date())` → `YYYYMMDDHHmmss` in Asia/Damascus), `transactionAmount` (`formatAmount(total_price)` → plain decimal string, e.g. `250000.00`, never exponent notation), `cardHolderPhoneNumber`, `cardHolderIPAddress` (**`clientIp`** from controller, was `''`), `cardHolderMailAddress`.
  - `formatSamaPayDate` and `formatAmount` live in `src/utils/samapay.js` (new, pure, unit-tested).
- `handleCallback`: unchanged logic; after `t.commit()` call `notificationService.notifyPaymentSuccess(booking.user_id, booking.booking_ref, payment.amount)` or `notifyPaymentFailed(...)` wrapped in `.catch(logger.error)` so a notification failure never fails the callback response.
- `getByTransactionRef(ref, requester)`: after loading, if `requester.role === 'customer' && payment.user_id !== requester.id` → 404 (same message as not found; do not leak existence).

#### `src/controllers/payment.controller.js`
- `initiate` passes `req.ip`; `getStatus` passes `req.user`.

#### `README.md` (backend) — new section "Testing SamaPay locally with ngrok"
1. `ngrok http 5000` → copy the `https://….ngrok-free.app` URL.
2. Set `SAMAPAY_CALLBACK_URL=https://….ngrok-free.app/api/payments/samapay/callback`, keep `SAMAPAY_REDIRECT_URL=http://localhost:3000/payment/result` (the redirect happens in your own browser, so localhost is fine).
3. Restart the backend, book a trip, click pay, complete on the SamaPay test page, land on `/payment/result`.
4. Watch `logs/combined.log` for `SamaPay callback received`.

#### Postman
No new requests; update the `Initiate Payment` example response.

### Frontend

- **`src/components/utils/samapay.js`**: delete `getClientIP` and the `api.ipify.org` fetch; `cardHolderIPAddress` comes from the backend (fallback `'0.0.0.0'` only if absent). Keep the default-filling for the date/indicator fields as a safety net. Keep `resolveMerchantKitUrl`.
- **`src/pages/Payment/PaymentResult.jsx`**:
  - Map backend `payment.status`: `success` → success screen; `failed` | `timeout` → failed screen; `initiated` | `pending` → new **pending** screen ("Waiting for the gateway to confirm…") that re-fetches `/payments/status/:ref` every 3 s up to 5 times, then shows the failed screen with a "check again" button if still pending.
  - Booking reference from `payment.Booking?.booking_ref`.
  - Do not trust URL `transactionStat` alone for the success screen — the backend status is authoritative; URL params only pick the initial optimistic state while loading.
- **`Booking.jsx` / `MyBookings.jsx`**: no changes (already call initiate + `submitToSamaPay`).
- i18n: add `payments.pending_title`, `payments.pending_desc`, `payments.check_again` (ar/en).

### Tests (`node --test`)
- `tests/samapay.utils.test.js`: `formatSamaPayDate` → 14 digits, Damascus offset; `formatAmount(250000)` → `'250000.00'`, `formatAmount('1.5')` → `'1.50'`, large values never use `e` notation.
- Manual: full ngrok round-trip for success and failure; second identical callback returns `Already processed`; customer A cannot read customer B's payment status (404).

---

## Part 3 — Docker (Dockerfile per service, compose for local, managed-platform deploy notes)

### Goal
`docker compose up --build` from `tourism-backend/` brings up MySQL + backend + frontend locally with one command; each repo has a production Dockerfile that Railway / Render / Fly can build directly.

### Decisions
- No Redis / Bull service (present in `package.json`, unused by code).
- The frontend container serves the built SPA with nginx **and proxies `/api/` and `/uploads/`** to the backend, so the frontend keeps its relative URLs and no CORS or `VITE_*` build variables are needed. The only runtime variable is `BACKEND_URL`.
- HTTPS is provided by the managed platform; no Caddy/Traefik in compose.
- `sequelize.sync()` (no `alter`) in production creates tables on first boot; migrations remain a listed future improvement.

### `tourism-backend/Dockerfile`
```
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
RUN mkdir -p uploads logs && chown -R node:node /app
USER node
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://localhost:5000/api/health || exit 1
CMD ["node", "src/app.js"]
```
`.dockerignore`: `node_modules`, `logs`, `uploads`, `.env`, `.git`, `docs`, `*.pdf`, `*.md`.

### `tourism-website/Dockerfile`
```
FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template
ENV BACKEND_URL=http://backend:5000
EXPOSE 80
```
`docker/nginx.conf.template` (the nginx image runs `envsubst` on `/etc/nginx/templates/*.template` at start):
- `location /api/ { proxy_pass ${BACKEND_URL}; proxy_set_header Host $host; X-Real-IP; X-Forwarded-For; X-Forwarded-Proto; }`
- `location /uploads/ { proxy_pass ${BACKEND_URL}; }`
- `location / { try_files $uri $uri/ /index.html; }`
- `client_max_body_size 12m;`
- long cache headers for `/assets/`.
`.dockerignore`: `node_modules`, `dist`, `.git`.

### `tourism-backend/docker-compose.yml`
```yaml
services:
  mysql:
    image: mysql:8.0
    environment: { MYSQL_DATABASE, MYSQL_USER, MYSQL_PASSWORD, MYSQL_ROOT_PASSWORD }   # from .env
    command: --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci
    volumes: [mysql_data:/var/lib/mysql]
    healthcheck: mysqladmin ping -h localhost, interval 10s, retries 10
  backend:
    build: .
    env_file: .env
    environment: { DB_HOST: mysql, DB_PORT: 3306, NODE_ENV: production, PORT: 5000 }
    depends_on: { mysql: { condition: service_healthy } }
    volumes: [uploads_data:/app/uploads]
    ports: ["5000:5000"]
  frontend:
    build: ../tourism-website
    environment: { BACKEND_URL: http://backend:5000 }
    depends_on: [backend]
    ports: ["3000:80"]
volumes: { mysql_data: {}, uploads_data: {} }
```
- Compose reads the same `.env` as the app: `MYSQL_*` are derived from `DB_NAME` / `DB_USER` / `DB_PASS` in the compose file, plus one compose-only key `MYSQL_ROOT_PASSWORD`, all documented in `.env.example` (no separate `.env.docker.example`). `DB_USER` must not be `root` (the MySQL image rejects it).
- Seed: `docker compose run --rm backend npm run seed`.
- The existing `.env` keys are reused unchanged; compose only overrides `DB_HOST`.

### `tourism-backend/DEPLOY.md`
Step-by-step for Railway (Render/Fly differ only in UI):
1. Create a project; add a **MySQL** service; copy its `DB_*` values.
2. Add service from the `tourism-backend` repo (Dockerfile auto-detected); set all `.env` variables; attach a **volume** mounted at `/app/uploads`; note the public URL.
3. Set `SAMAPAY_CALLBACK_URL=https://<backend-public>/api/payments/samapay/callback`; give that URL + IPs to SamaPay for whitelisting.
4. Add service from the `tourism-website` repo; set `BACKEND_URL=http://<backend-service>.railway.internal:5000` (private network) — or the public backend URL; note the public frontend URL.
5. On the backend set `FRONTEND_URL` / `APP_URL` / `SAMAPAY_REDIRECT_URL=https://<frontend-public>/payment/result`.
6. Run the seed once: `railway run npm run seed` (or the platform's one-off command).
7. Smoke test: `/api/health`, login as admin, register a customer (OTP via Gmail), book, pay.

### Tests
- `docker compose up --build` → `curl localhost:5000/api/health` and `curl localhost:3000/api/health` (through the proxy) both return `success: true`; `localhost:3000` serves the SPA and deep links (`/trips`) work on refresh; an uploaded hotel image is reachable at `localhost:3000/uploads/hotels/…` and survives `docker compose restart`.

---

## Out of scope
- Google/Facebook OAuth, Redis caching, DB migrations, automated end-to-end tests, Caddy/TLS in compose, SamaPay production credentials.
