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

## SamaPay

The gateway is a **redirect-and-callback** integration: the backend never sees card data. `POST /api/payments/initiate/:bookingId` returns `merchant_kit_url` plus a `form_data` object; the browser POSTs that form to SamaPay as `application/x-www-form-urlencoded`.

### Where the parameters come from

| Field | Source |
| --- | --- |
| `pspId`, `mpiId`, `cardAcceptor`, `merchantKitId`, `mcc`, `authenticationToken` | SamaPay, per merchant. The values in `.env.example` are the **test** ones from SamaPay's `Merchant Integration` Postman collection. |
| `currency`, `countryCode` | Both `SYP` — `countryCode` really does carry the currency code here, per the collection. |
| `transactionTypeIndicator` | Constant `SS`. |
| `dateTimeBuyer`, `dateTimeSIC` | `YYYYMMDDHHmmss` in Damascus time (fixed UTC+3), built by `src/utils/samapay.js`. |
| `transactionAmount` | Plain decimal, two places (`"250000.00"`). |
| `cardHolderIPAddress` | The buyer's public IP. Loopback/private addresses are replaced with `SAMAPAY_FALLBACK_BUYER_IP` because the gateway rejects them. |
| `transactionReference` | Our own `TXN…` reference; SamaPay echoes it back as `idTransaction`. |

### Callback contract

SamaPay POSTs `{ "idTransaction": "...", "transactionStat": "S" | "F" }` to `SAMAPAY_CALLBACK_URL` and expects **`{"responseCode":"OK"}`** when the notification was processed, or `{"responseCode":"KO"}` when it was not. It retries until acknowledged, so the endpoint is idempotent: a repeat for an already-final payment answers `OK` without changing anything.

### Testing locally with ngrok

SamaPay must reach your callback URL over HTTPS, so expose the backend:

1. `ngrok http 5000` and copy the `https://xxxx.ngrok-free.app` URL.
2. In `.env` set `SAMAPAY_CALLBACK_URL=https://xxxx.ngrok-free.app/api/payments/samapay/callback` and keep `SAMAPAY_REDIRECT_URL=http://localhost:3000/payment/result` (the redirect happens in your own browser, so localhost is fine).
3. Restart the backend (`npm run dev`).
4. Book a trip, initiate payment, complete it on the SamaPay test page.
5. `logs/combined.log` shows `SamaPay callback received` followed by the status update; `GET /api/notifications` shows the `payment_success` / `payment_failed` notification.

Every ngrok restart gives a new URL — update `SAMAPAY_CALLBACK_URL` and restart.

Without ngrok you can simulate the gateway:

```bash
curl -X POST http://localhost:5000/api/payments/samapay/callback \
  -H 'Content-Type: application/json' \
  -d '{"idTransaction":"<transaction_ref>","transactionStat":"S"}'
# → {"responseCode":"OK","message":"Payment success"}
```

## Docker

See [DEPLOY.md](DEPLOY.md) for `docker compose up --build` and managed-platform deployment.
