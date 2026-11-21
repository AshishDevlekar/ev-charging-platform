# ADR-004: BullMQ for payments and maintenance

**Status:** accepted

**Context:** Payment providers are slow and fail. Ending a session must not wait on one.

**Decision:** BullMQ on the existing Redis. Payment jobs use `jobId = payment id`, 3 attempts and exponential backoff. The maintenance sweep is a repeatable job with a fixed scheduler id, so several instances do not duplicate it. `bullmq` is used directly because the NestJS wrapper lagged the framework version.

**Consequences:** Retries and scheduling come for free. Redis becomes a dependency for correctness of payments, which is why the idempotency key and the guarded update also exist in the database.