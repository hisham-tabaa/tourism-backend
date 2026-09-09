# Part 3 — Docker Packaging Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `docker compose up --build` from `tourism-backend/` starts MySQL + backend + frontend locally in one command, and each repo has a production Dockerfile that Railway / Render / Fly can build directly.

**Architecture:** The backend image runs Node directly. The frontend image builds the Vite bundle and serves it with nginx, which also proxies `/api/` and `/uploads/` to the backend (`BACKEND_URL`), so the SPA keeps its relative URLs and needs no CORS or build-time variables. Compose wires the three services with health checks and named volumes.

**Tech Stack:** Docker 29, Compose v5, `node:24-alpine`, `nginx:1.27-alpine`, `mysql:8.0`.

**Spec:** `docs/superpowers/specs/2026-09-09-otp-payment-docker-design.md` (Part 3).

## Global Constraints

- No Redis/Bull service (unused by the code).
- No TLS termination in compose — the managed platform provides HTTPS.
- `BACKEND_URL` must have **no trailing slash** (nginx `proxy_pass` forwards the full original URI).
- MySQL's `MYSQL_USER` cannot be `root`; the compose stack uses a dedicated user from `DB_USER` (default `tourism`).
- The backend's `sequelize.sync()` creates tables on first boot in production (no migrations).
- The frontend build context is the sibling directory `../tourism-website`; both repos must be cloned side by side.

---

## File map

**Backend (create):** `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `DEPLOY.md`
**Backend (modify):** `.env.example`, `.gitignore`
**Frontend (create):** `Dockerfile`, `.dockerignore`, `docker/nginx.conf.template`

---

### Task 1: Backend Dockerfile

**Files:**
- Create: `Dockerfile`
- Create: `.dockerignore`

**Interfaces:**
- Produces: image listening on `5000`, health check on `/api/health`, uploads at `/app/uploads`, logs at `/app/logs`.

- [ ] **Step 1: Create `.dockerignore`**

```
node_modules
logs
uploads
.env
.env.*
!.env.example
.git
docs
scripts
tests
*.pdf
*.md
Tourism_System_API.postman_collection.json
```

- [ ] **Step 2: Create `Dockerfile`**

```dockerfile
FROM node:24-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src

# uploads/ and logs/ are written at runtime (mount a volume on /app/uploads in production)
RUN mkdir -p uploads logs && chown -R node:node /app
USER node

EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://localhost:5000/api/health || exit 1

CMD ["node", "src/app.js"]
```

- [ ] **Step 3: Build and inspect**

Run: `docker build -t tourism-backend .`
Expected: ends with `naming to docker.io/library/tourism-backend`.
Run: `docker run --rm tourism-backend sh -c "ls /app && id"`
Expected: `logs node_modules package.json package-lock.json src uploads` and `uid=1000(node)`.
(The container cannot start fully without MySQL yet — that is Task 4.)

- [ ] **Step 4: Commit**

```bash
git add Dockerfile .dockerignore
git commit -m "build: production Dockerfile for the backend"
```

---

### Task 2: Frontend Dockerfile with nginx proxy

**Files:**
- Create: `../tourism-website/Dockerfile`
- Create: `../tourism-website/.dockerignore`
- Create: `../tourism-website/docker/nginx.conf.template`

**Interfaces:**
- Consumes env `BACKEND_URL` (default `http://backend:5000`).
- Produces: image listening on `80`; `/api/*` and `/uploads/*` proxied to `BACKEND_URL`; everything else served from the SPA with history fallback.

- [ ] **Step 1: Create `.dockerignore`** (frontend)

```
node_modules
dist
.git
*.md
```

- [ ] **Step 2: Create `docker/nginx.conf.template`**

The official nginx image runs `envsubst` on `/etc/nginx/templates/*.template` at start, substituting only variables that exist in the environment — so `$host`, `$remote_addr`, etc. stay untouched while `${BACKEND_URL}` is replaced.
```nginx
server {
    listen 80;
    server_name _;

    root /usr/share/nginx/html;
    index index.html;

    client_max_body_size 12m;
    gzip on;
    gzip_types text/plain text/css application/json application/javascript image/svg+xml;

    location /api/ {
        proxy_pass ${BACKEND_URL};
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }

    location /uploads/ {
        proxy_pass ${BACKEND_URL};
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
        try_files $uri =404;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

- [ ] **Step 3: Create `Dockerfile`** (frontend)

```dockerfile
# ── Stage 1: build the Vite bundle ──
FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# ── Stage 2: serve with nginx and proxy /api + /uploads to the backend ──
FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template
ENV BACKEND_URL=http://backend:5000
EXPOSE 80
```

- [ ] **Step 4: Build and check the rendered config**

Run (from `tourism-website/`): `docker build -t tourism-frontend .`
Expected: the Vite build prints `✓ built in …` and the image is tagged.
Run: `docker run --rm -e BACKEND_URL=http://example:9999 tourism-frontend sh -c "nginx -t 2>&1; cat /etc/nginx/conf.d/default.conf | grep proxy_pass"`
Expected: `syntax is ok`, `test is successful`, and two lines `proxy_pass http://example:9999;` — no literal `${BACKEND_URL}` left and `$host` still present in the file.

- [ ] **Step 5: Commit (frontend repo)**

```bash
git add Dockerfile .dockerignore docker/nginx.conf.template
git commit -m "build: production Dockerfile with nginx SPA + API proxy"
```

---

### Task 3: Compose file and env

**Files:**
- Create: `docker-compose.yml`
- Modify: `.env.example`
- Modify: `.gitignore`

**Interfaces:**
- Consumes: backend image (Task 1), frontend image (Task 2), `.env` variables `DB_NAME`, `DB_USER`, `DB_PASS`, `MYSQL_ROOT_PASSWORD`.
- Produces: `mysql`, `backend` (host port 5000), `frontend` (host port 3000); volumes `mysql_data`, `uploads_data`.

- [ ] **Step 1: Create `docker-compose.yml`**

```yaml
services:
  mysql:
    image: mysql:8.0
    command: --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci
    environment:
      MYSQL_DATABASE: ${DB_NAME:-tourism_db}
      MYSQL_USER: ${DB_USER:-tourism}
      MYSQL_PASSWORD: ${DB_PASS:-tourism_pass}
      MYSQL_ROOT_PASSWORD: ${MYSQL_ROOT_PASSWORD:-root_pass}
    volumes:
      - mysql_data:/var/lib/mysql
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "localhost", "-u", "root", "-p${MYSQL_ROOT_PASSWORD:-root_pass}"]
      interval: 10s
      timeout: 5s
      retries: 10

  backend:
    build: .
    env_file: .env
    environment:
      NODE_ENV: production
      PORT: 5000
      DB_HOST: mysql
      DB_PORT: 3306
      DB_NAME: ${DB_NAME:-tourism_db}
      DB_USER: ${DB_USER:-tourism}
      DB_PASS: ${DB_PASS:-tourism_pass}
      FRONTEND_URL: ${FRONTEND_URL:-http://localhost:3000}
      APP_URL: ${APP_URL:-http://localhost:5000}
    depends_on:
      mysql:
        condition: service_healthy
    volumes:
      - uploads_data:/app/uploads
    ports:
      - "5000:5000"

  frontend:
    build: ../tourism-website
    environment:
      BACKEND_URL: http://backend:5000
    depends_on:
      - backend
    ports:
      - "3000:80"

volumes:
  mysql_data:
  uploads_data:
```

- [ ] **Step 2: Document compose variables in `.env.example`**

Replace the `# Database` block with:
```
# Database
# With docker compose: DB_HOST is overridden to "mysql"; DB_USER must NOT be root
# (the MySQL image refuses MYSQL_USER=root) — use a dedicated user.
DB_HOST=localhost
DB_PORT=3306
DB_NAME=tourism_db
DB_USER=tourism
DB_PASS=tourism_pass
# Only used by docker compose for the MySQL container's root account
MYSQL_ROOT_PASSWORD=root_pass
```

- [ ] **Step 3: Make sure `.env` stays out of git and images**

`.gitignore` already lists `.env`; confirm with `git check-ignore .env` → prints `.env`. (Task 1's `.dockerignore` excludes it from the image; compose reads it from the host.)

- [ ] **Step 4: Validate the compose file**

Run: `docker compose config --quiet && echo OK`
Expected: `OK` (no warnings about undefined variables once `.env` exists).

- [ ] **Step 5: Commit**

```bash
git add docker-compose.yml .env.example
git commit -m "build: docker compose for mysql + backend + frontend"
```

---

### Task 4: Bring the stack up and smoke-test

**Files:** none

- [ ] **Step 1: Prepare `.env`**

Copy `.env.example` → `.env` if missing; set `DB_USER=tourism`, `DB_PASS`, `MYSQL_ROOT_PASSWORD`, real `JWT_*` secrets, `EMAIL_DRIVER=log`.

- [ ] **Step 2: Build and start**

Run: `docker compose up --build -d`
Expected: three containers; `docker compose ps` shows `mysql` **healthy**, `backend` **healthy** (after ~20 s), `frontend` running.
Run: `docker compose logs backend --tail 20`
Expected: `Database connection established`, `Database synced`, `Server running on port 5000`, `Payment timeout sweeper every 300000 ms`.

- [ ] **Step 3: Seed**

Run: `docker compose run --rm backend npm run seed`
Expected: `Admin user created: admin@tourism.sy / Admin@123456` and the seed completes. (Warning: the seeder uses `sync({ force: true })` — it wipes data. Run once.)

- [ ] **Step 4: Smoke-test**

```bash
curl -s http://localhost:5000/api/health
curl -s http://localhost:3000/api/health
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/trips
```
Expected: both health calls return `{"success":true,…}` (the second one through nginx); the deep link returns `200` (SPA fallback).
Open `http://localhost:3000` in a browser, log in as admin, upload a hotel image (or `POST /api/hotels/:id/image` via Postman on port 5000).
Expected: the image loads at `http://localhost:3000/uploads/hotels/<file>`.
Run: `docker compose restart backend` then reload the image URL.
Expected: still 200 (volume persisted).

- [ ] **Step 5: Tear down check**

Run: `docker compose down` then `docker compose up -d` and log in again.
Expected: users and uploads survive (named volumes). `docker compose down -v` is the only thing that erases them.

---

### Task 5: `DEPLOY.md` for managed platforms

**Files:**
- Create: `DEPLOY.md`

- [ ] **Step 1: Write `DEPLOY.md`**

````markdown
# Deployment

## Local (docker compose)

Both repos must sit side by side (`tourism-backend/` and `tourism-website/`).

```bash
cd tourism-backend
cp .env.example .env        # set DB_USER (not root), DB_PASS, MYSQL_ROOT_PASSWORD, JWT_*, SMTP_*, SAMAPAY_*
docker compose up --build -d
docker compose run --rm backend npm run seed   # first time only — wipes data
```

- Frontend: http://localhost:3000 (nginx serves the SPA and proxies `/api` + `/uploads` to the backend)
- Backend: http://localhost:5000/api/health
- Data lives in the named volumes `mysql_data` and `uploads_data`; `docker compose down -v` deletes them.

## Managed platform (Railway — Render/Fly are the same steps in a different UI)

Each repo is deployed as its own service from its Dockerfile.

1. **Database** — add a MySQL service. Note host, port, database, user, password.
2. **Backend** — "New service → GitHub repo → tourism-backend". Railway detects the Dockerfile.
   - Variables: every key from `.env.example` (`DB_*` from step 1, `NODE_ENV=production`, `PORT=5000`, `JWT_*`, `EMAIL_DRIVER=smtp` + `SMTP_*`, `SAMAPAY_*`).
   - Volume: mount at `/app/uploads` (uploaded images must survive redeploys).
   - Expose the service; note the public URL, e.g. `https://tourism-backend.up.railway.app`.
3. **SamaPay** — set `SAMAPAY_CALLBACK_URL=https://<backend-public>/api/payments/samapay/callback`. Give this URL (and the platform's egress IPs, if SamaPay whitelists) to SamaPay; put SamaPay's callback IPs in `SAMAPAY_ALLOWED_IPS`.
4. **Frontend** — "New service → GitHub repo → tourism-website".
   - Variable: `BACKEND_URL=http://<backend-service-name>.railway.internal:5000` (private network, no trailing slash). If private networking is unavailable, use the public backend URL (`https://…`, no trailing slash).
   - Expose it; note the public URL, e.g. `https://tourism.up.railway.app`.
5. **Back on the backend**, set `FRONTEND_URL=https://<frontend-public>`, `APP_URL=https://<backend-public>`, `SAMAPAY_REDIRECT_URL=https://<frontend-public>/payment/result`. Redeploy.
6. **Seed once**: `railway run npm run seed` (or the platform's one-off command / shell) — it wipes the database, so never run it twice on production.
7. **Smoke test**: `https://<backend-public>/api/health`, open the frontend, log in as admin, register a customer (OTP arrives by Gmail), book, pay through SamaPay, confirm the callback in the backend logs.

### Notes
- The backend trusts one proxy hop (`app.set('trust proxy', 1)`), which matches these platforms.
- Tables are created by `sequelize.sync()` on first boot; schema changes after go-live need migrations.
- Rotate `JWT_SECRET`, `JWT_REFRESH_SECRET`, and the SamaPay production token in the platform's variables — never commit them.
````

- [ ] **Step 2: Cross-link from `README.md`**

Confirm `README.md` (created in Part 2) already contains the `## Docker` section pointing to `DEPLOY.md`; if Part 2 was not executed yet, append:
```markdown
## Docker

See `DEPLOY.md` (local `docker compose up --build` and managed-platform deployment).
```

- [ ] **Step 3: Commit**

```bash
git add DEPLOY.md README.md
git commit -m "docs: local compose and managed-platform deployment guide"
```
