# Demo script (about 5 minutes)

Open before starting: Docker, backend, frontend, AI service, and the backend terminal visible.

1. **The idea (20 s).** "EV charging platform: find, reserve, charge, pay. Modular monolith plus a Python AI service."
2. **Nearby search (40 s).** Stations page, change radius, filter CHADEMO. Say: PostGIS `ST_DWithin` on a GiST index, distances in real metres.
3. **Forecast (30 s).** Open a station. Point at the demand bars and the best time. Say: FastAPI model, 2 second timeout, graceful fallback. Be upfront that the training data is synthetic.
4. **Booking (60 s).** Book a charger. Book the same slot again and show the conflict. Say: Redis lock first, exclusion constraint as the guarantee.
5. **Charging live (60 s).** Start charging. Watch energy and cost climb. Say: simulator behind a `ChargerDriver` interface, Socket.IO rooms, JWT checked on connect.
6. **Payment (40 s).** Stop. Payment goes Processing to Succeeded. Show a retry in the backend log if one happens. Say: BullMQ, idempotency key, guarded update.
7. **Auth (30 s).** In DevTools set the token to `garbage` and click around. Say: silent refresh, rotation, reuse detection, httpOnly cookie.
8. **Close (20 s).** "Honest limits: simulator, mock payments, synthetic model. Each is one class to swap."

## Optional proofs if asked

- Concurrency: fire 10 identical booking requests, exactly one gets 201.
- `docs/database-erd.md` for the schema.