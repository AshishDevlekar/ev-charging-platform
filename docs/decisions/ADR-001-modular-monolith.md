# ADR-001: Modular monolith first

**Status:** accepted

**Context:** A solo project with tightly related domains (reservations, charging, payments). Distributed systems add network failure, deployment and debugging cost.

**Decision:** One NestJS app with strict module boundaries. Modules call each other's exported services and never read each other's tables.

**Consequences:** Simple deployment and local development, transactions stay easy. Scaling is per application, not per module. The boundaries allow extracting a service later, for example charging if telemetry volume grows.