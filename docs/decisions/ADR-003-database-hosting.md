# ADR-003: Database hosting

**Status:** accepted

**Decision:** PostgreSQL with PostGIS in Docker locally (`postgis/postgis:16-3.4`). For a demo, a managed Postgres with PostGIS (Neon or Supabase). The app reads one `DATABASE_URL`.

**Consequences:** Moving between environments is a configuration change. Extensions are enabled by `infra/postgres/init.sql` locally and must be enabled manually on a managed host.