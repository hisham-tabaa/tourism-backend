# Deployment

## Local: docker compose

From `tourism-backend/`:

```bash
cp .env.example .env        # fill in JWT secrets, SMTP and SamaPay values
docker compose up -d --build
docker compose exec backend node src/seeders/seed.js   # first boot only — DROPS and recreates all tables
curl http://localhost:5000/api/health
```

Services:

| Service | Image / build | Host port | Notes |
| --- | --- | --- | --- |
| `mysql` | `mysql:8.0` | — | utf8mb4, health-checked; data in the `mysql_data` volume |
| `backend` | this repo's `Dockerfile` | 5000 | waits for MySQL to be healthy; uploads in the `uploads_data` volume |
| `frontend` | `../tourism-website` | 3000 | **optional** — behind the `frontend` profile |

The frontend is not part of the default stack because it lives in a separate repo. With that repo cloned next to this one:

```bash
docker compose --profile frontend up -d --build
```

Useful commands:

```bash
docker compose ps                    # health of each service
docker compose logs -f backend       # follow backend logs
docker compose down                  # stop (keeps volumes)
docker compose down -v               # stop and DELETE the database + uploads
```

### Compose gotchas

- `DB_USER` must **not** be `root` — the MySQL image refuses `MYSQL_USER=root`. Use the dedicated `tourism` user; the root password is separate (`MYSQL_ROOT_PASSWORD`).
- `DB_HOST` is overridden to `mysql` inside compose regardless of what `.env` says.
- Tables are created by `sequelize.sync()` on first boot; there are no migrations yet.
- `uploads` is a named volume. `docker compose down -v` erases uploaded images.

## Managed platforms (Railway / Render / Fly)

The `Dockerfile` is self-contained, so any platform that builds a Dockerfile works:

1. Point the service at this repo; the platform detects `Dockerfile` automatically.
2. Add a MySQL 8 database (managed add-on) and set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS` from its connection details.
3. Set the remaining environment variables from `.env.example` — at minimum `NODE_ENV=production`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `FRONTEND_URL`, `APP_URL`, the `SMTP_*` block with `EMAIL_DRIVER=smtp`, and the `SAMAPAY_*` block.
4. The container listens on `5000` and answers `GET /api/health` — use that as the platform health check.
5. Attach a persistent disk at `/app/uploads`, otherwise uploaded images vanish on every redeploy.
6. Run the seeder **once** from the platform shell: `node src/seeders/seed.js`. It drops existing tables, so never run it against live data.

### Going live with SamaPay

- `SAMAPAY_CALLBACK_URL` must be the deployed HTTPS URL: `https://<your-host>/api/payments/samapay/callback`. SamaPay calls it server-to-server, so it has to be publicly reachable.
- `SAMAPAY_REDIRECT_URL` is where the buyer's browser lands — the frontend, e.g. `https://<frontend-host>/payment/result`.
- Replace the test credentials (`cardAcceptor`, `merchantKitId`, `mcc`, `authenticationToken` and the `SAMAPAY_MERCHANT_KIT_URL` host) with the production values SamaPay issues for the merchant.
- Set `SAMAPAY_ALLOWED_IPS` to SamaPay's callback source IPs once they provide them; empty means any source is accepted, which is fine only for testing.
- The app sets `trust proxy`, so `req.ip` is the real client address behind the platform's load balancer.
