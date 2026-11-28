# EV Charging Platform

![CI](https://github.com/AshishDevlekar/ev-charging-platform/actions/workflows/ci.yml/badge.svg)

**Live demo:** https://ev-charging-platform-psi.vercel.app

Hosted on free tiers (Vercel, Render, Neon, Upstash): the first request after idle can take 30 to 60 seconds, and the demand forecast may show "unavailable" while the AI service wakes up.

A full-stack EV charging platform: find nearby stations, reserve a charger without double-booking, charge with live readings, and pay. It is built as a **modular monolith** with a separate Python AI service.

## Screenshots

![Map](docs/screenshots/map.png)
![Booking](docs/screenshots/booking.png)
![Live charging](docs/screenshots/charging.png)

## What it does

- **Auth:** register and login, short-lived JWT access tokens, rotating refresh tokens in an httpOnly cookie, roles (driver, admin)
- **Stations:** PostGIS "nearby" search with connector filter, admin-only station and charger management
- **Reservations:** double-booking is prevented by a Redis lock plus a PostgreSQL exclusion constraint, with a state machine for status changes
- **Charging sessions:** a `ChargerDriver` interface with a simulator behind it, live energy and cost over WebSockets
- **Payments:** a BullMQ worker with retries, backoff and idempotency keys, using a mock provider
- **AI service:** demand forecast per hour and a "best time to charge" window (FastAPI, scikit-learn)

## Architecture

```mermaid
flowchart LR
    U[User] --> FE[React + TypeScript + Tailwind]
    FE -- REST + Socket.IO --> API[NestJS modular monolith]
    API --> PG[(PostgreSQL + PostGIS)]
    API --> R[(Redis)]
    R --> Q[BullMQ workers]
    API -- HTTP, 2s timeout --> AI[FastAPI AI service]
    API -- ChargerDriver --> SIM[Charger simulator]
    Q --> PAY[Payment provider mock]
```

Inside the monolith, modules talk only through exported services, never through each other's tables:

`auth` · `users` · `vehicles` · `stations` · `reservations` · `charging` · `payments` · `ai-client`

More detail: [docs/architecture.md](docs/architecture.md), [ERD](docs/database-erd.md), [decisions](docs/decisions/).

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, Socket.IO client |
| Backend | Node.js, NestJS, TypeScript, TypeORM (SQL migrations) |
| Data | PostgreSQL 16 with PostGIS, Redis 7 |
| Jobs | BullMQ |
| AI | Python, FastAPI, scikit-learn |
| Infra | Docker Compose |

## Run it locally

Requirements: Node 24+, Docker Desktop, Python 3.11+.

```bash
cp .env.example .env
docker compose up -d                      # Postgres + PostGIS, Redis

cd backend && npm install
npm run migration:run                     # create the schema
npm run start:dev                         # http://localhost:3000  (Swagger at /docs)

cd ../frontend && npm install
npm run dev                               # http://localhost:5173

cd ../ai-service
python -m venv .venv && source .venv/Scripts/activate   # Windows Git Bash
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Load demo stations: `docker exec -i ev-postgres psql -U ev_user -d ev_charging < infra/postgres/seed-stations.sql`
Import real stations from OpenStreetMap: `node backend/scripts/import-osm.mjs`

To get an admin, register, then run:
`docker exec ev-postgres psql -U ev_user -d ev_charging -c "UPDATE users SET role='ADMIN' WHERE email='you@example.com';"`

## Tests

```bash
cd backend
npm run test        # unit tests: auth, reservations, state machine, charging maths, payments
npm run test:e2e    # needs Postgres + Redis running
```

The e2e suite fires 10 parallel booking requests at the same charger and slot and asserts exactly one succeeds. A second test bypasses Redis and the service and shows the PostgreSQL exclusion constraint alone also allows only one insert.

It runs against a separate database whose name must end in `_test`:

```bash
docker exec ev-postgres psql -U ev_user -d postgres -c "CREATE DATABASE ev_charging_test;"
docker exec ev-postgres psql -U ev_user -d ev_charging_test -c "CREATE EXTENSION IF NOT EXISTS postgis; CREATE EXTENSION IF NOT EXISTS btree_gist; CREATE EXTENSION IF NOT EXISTS pgcrypto;"
```

Then run the migrations against it (PowerShell shown; in bash use `DATABASE_URL=... npm run migration:run`):

```powershell
$env:DATABASE_URL="postgres://ev_user:ev_password@localhost:5432/ev_charging_test"
npm run migration:run
Remove-Item Env:DATABASE_URL
```

CI runs lint, build, unit tests, migrations and e2e on every push.

## Honest limits

- The charger is a **simulator**. Real hardware would be one new `ChargerDriver` class (OCPP or MQTT).
- Payments use a **mock provider**. A real gateway would be one new `PaymentProvider` class.
- The demand model trains on **synthetic data**. In production it trains on `charging_sessions` and retrains on a schedule.
- Live session totals are held in memory, so a backend restart interrupts running sessions (they are marked `INTERRUPTED` on startup).
