# Architecture

## Shape: modular monolith

One NestJS application, split into modules with clear boundaries. It is simple to build, test and deploy. If a module ever needs to scale alone, the boundaries are already drawn.

## Request flow: booking a charger

1. The browser sends `POST /reservations` with a JWT.
2. `JwtAuthGuard` verifies the token. The service checks the vehicle belongs to the user.
3. The service checks the charger is bookable and the connector matches the vehicle.
4. A Redis lock `lock:charger:<id>` is taken (`SET NX PX`, random token).
5. The row is inserted. The database exclusion constraint rejects an overlapping live booking.
6. The lock is released with a Lua compare-and-delete.

Three layers: validation in code, the lock as a cheap early filter, the constraint as the guarantee.

## Charging flow

1. `POST /sessions` for a `CONFIRMED` reservation (up to 15 minutes before the slot).
2. A session row is inserted. A partial unique index allows one live session per charger.
3. `ChargerDriver.start()` begins telemetry. The simulator emits a reading every 2 seconds.
4. Each reading updates the database, then is pushed to the room `session:<id>` over Socket.IO.
5. `POST /sessions/:id/stop` completes the session, frees the charger, completes the reservation and queues a payment.

If a step fails after the session row exists, the code compensates so a charger is never stuck in `CHARGING`.

## Payment flow

The payment row is created with a unique `idempotency_key` (`session:<id>`). A BullMQ job is queued with `jobId = payment id`, 3 attempts and exponential backoff. The worker updates the row with `WHERE status = 'PENDING'`, so only one worker can finish it. Success or final failure is pushed to the browser.

## Background jobs

- `payments` queue: charge worker
- `reservation-maintenance` queue: runs every minute, marks past `CONFIRMED` reservations as `NO_SHOW` and stale `PENDING` as `EXPIRED`

## Security

- Passwords hashed with bcrypt (cost 12). The hash column is never selected by default.
- Access token: 15 minutes, in memory and local storage. Refresh token: 7 days, httpOnly cookie, sent only to `/auth/*`, stored hashed, rotated on every use, family revoked on reuse.
- Ownership is enforced in queries (`WHERE id AND user_id`). Someone else's resource looks like a 404.
- Request bodies are validated and unknown fields are rejected.
- Environment variables are validated at startup, and the app refuses to boot if one is missing.

## Failure behaviour

| Failure | Result |
|---|---|
| AI service down | Forecast card says unavailable, everything else works |
| Redis lock lost | The exclusion constraint still prevents double booking |
| Payment provider fails | Retried 3 times, then marked `FAILED` and shown to the user |
| Backend restarts mid-charge | Sessions marked `INTERRUPTED`, chargers freed |