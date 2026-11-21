# Interview Q&A

**Why a monolith?** The domains share transactions and change together. Boundaries are enforced at module level, so extraction stays possible. Microservices would add failure modes without a scaling reason.

**How do you prevent double booking?** Three layers. Code validation, a Redis lock per charger as a cheap early filter, and a PostgreSQL exclusion constraint on `(charger_id, tstzrange(start, end))` for live statuses. The constraint is the guarantee, so a lost or expired lock cannot cause a double booking. I tested it with 10 simultaneous requests: one succeeds.

**Why is your Redis lock safe?** `SET NX PX` with a random token, and release through a Lua script that deletes only if the token still matches, so one request cannot release another's lock. The TTL prevents a crashed process from holding it forever.

**Why `[)` ranges?** A booking ending at 11:00 and another starting at 11:00 should not conflict.

**How do payments avoid double charging?** A unique `idempotency_key` per session, a BullMQ `jobId` equal to the payment id, a guarded `UPDATE ... WHERE status = 'PENDING'`, and the provider's own idempotency. Retries and duplicate calls are safe.

**What if the app crashes between ending a session and creating the payment?** No payment would exist. That is a known gap. The fix is a reconciliation job that finds completed sessions without a payment, or writing both in one transaction with an outbox.

**How does auth work?** Short-lived access token in the Authorization header, rotating refresh token in an httpOnly cookie scoped to `/auth`, stored hashed. Reusing an old refresh token revokes the whole family. The client shares one refresh call across concurrent 401s.

**Why store money as integers?** Floats cause rounding errors. Amounts are paise, and the column names end in `_paise`.

**How does the nearby search stay fast?** `geography` column with a GiST index, and `ST_DWithin` uses the index to find candidates. Sorting by `ST_Distance` runs only on those.

**How do WebSockets stay secure?** The JWT is verified at connection. Subscribing to a session re-checks ownership in the database. Rooms are per session, so a publish reaches only the right viewer. With several backend instances I would add the Socket.IO Redis adapter.

**Is the AI real?** The pipeline is real: a trained scikit-learn model behind a typed API, with timeout and fallback. The training data is synthetic because there is no history yet. In production it trains on `charging_sessions` and retrains on a schedule.

**What would you do next?** Reconciliation job for payments, caching and a circuit breaker for the AI call, cleanup of old refresh tokens, per-station forecasts, a real OCPP driver, automated tests in CI.