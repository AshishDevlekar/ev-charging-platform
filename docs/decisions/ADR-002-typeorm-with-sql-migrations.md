# ADR-002: TypeORM with hand-written SQL migrations

**Status:** accepted

**Context:** The schema needs PostGIS `geography`, a GiST exclusion constraint and partial unique indexes. Prisma has no native support for these.

**Decision:** TypeORM for entities and simple queries. Migrations are explicit SQL and the source of truth. `synchronize` is never used. Spatial queries use raw SQL.

**Consequences:** Full control over constraints that carry the correctness guarantees. More SQL to write and review. Entities and migrations must be kept in step by hand.