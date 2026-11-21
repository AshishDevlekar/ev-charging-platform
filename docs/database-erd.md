# Database ERD

```mermaid
erDiagram
    users ||--o{ vehicles : owns
    users ||--o{ reservations : makes
    users ||--o{ charging_sessions : starts
    users ||--o{ payments : pays
    users ||--o{ notifications : receives
    stations ||--o{ chargers : has
    chargers ||--o{ reservations : booked_in
    chargers ||--o{ charging_sessions : used_in
    vehicles ||--o{ reservations : for
    vehicles ||--o{ charging_sessions : charged
    reservations ||--o| charging_sessions : becomes
    charging_sessions ||--o{ payments : billed_by
```

## Key decisions
- UUID primary keys (`gen_random_uuid()`).
- Money is integer paise, INR only.
- `stations.location` is `geography(Point, 4326)` with a GiST index.
- `reservations` has an exclusion constraint: no two active bookings can overlap on one charger.
- `charging_sessions` has a partial unique index: one live session per charger.
- Status columns are PostgreSQL enums, matching the state machines in code.
- Migrations are the source of truth; `synchronize` is always false.