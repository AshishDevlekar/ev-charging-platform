# ADR-006: Rotating refresh tokens in an httpOnly cookie

**Status:** accepted

**Decision:** 15 minute access tokens plus 7 day refresh tokens. The refresh token is random, stored hashed, sent as an httpOnly cookie scoped to `/auth`, rotated on every use. Reuse of a revoked token revokes the whole family.

**Consequences:** A stolen access token is short-lived. A stolen refresh token is detected on first reuse. Costs one table and a refresh call in the client, which shares a single in-flight refresh across requests.