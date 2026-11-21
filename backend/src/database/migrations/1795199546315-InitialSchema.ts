import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1795200000000 implements MigrationInterface {
  name = 'InitialSchema1795200000000';

  public async up(q: QueryRunner): Promise<void> {
    // ---------- enums ----------
    await q.query(`CREATE TYPE user_role AS ENUM ('DRIVER','ADMIN')`);
    await q.query(`CREATE TYPE connector_type AS ENUM ('CCS2','CHADEMO','TYPE2','GBT','BHARAT_AC001','BHARAT_DC001')`);
    await q.query(`CREATE TYPE charger_status AS ENUM ('AVAILABLE','RESERVED','CHARGING','FAULTED','OFFLINE')`);
    await q.query(`CREATE TYPE reservation_status AS ENUM ('PENDING','CONFIRMED','ACTIVE','COMPLETED','CANCELLED','EXPIRED','NO_SHOW')`);
    await q.query(`CREATE TYPE session_status AS ENUM ('STARTING','IN_PROGRESS','COMPLETED','FAILED','INTERRUPTED')`);
    await q.query(`CREATE TYPE payment_status AS ENUM ('PENDING','SUCCEEDED','FAILED','REFUNDED')`);

    // ---------- users ----------
    await q.query(`
      CREATE TABLE users (
        id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email         varchar(255) NOT NULL,
        password_hash varchar(255) NOT NULL,
        full_name     varchar(120) NOT NULL,
        phone         varchar(20),
        role          user_role NOT NULL DEFAULT 'DRIVER',
        is_active     boolean NOT NULL DEFAULT true,
        created_at    timestamptz NOT NULL DEFAULT now(),
        updated_at    timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE UNIQUE INDEX uq_users_email_lower ON users (lower(email))`);

    // ---------- vehicles ----------
    await q.query(`
      CREATE TABLE vehicles (
        id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id             uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        make                varchar(60) NOT NULL,
        model               varchar(60) NOT NULL,
        plate_number        varchar(20) NOT NULL UNIQUE,
        connector_type      connector_type NOT NULL,
        battery_capacity_kwh numeric(5,1) NOT NULL CHECK (battery_capacity_kwh > 0),
        created_at          timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX idx_vehicles_user ON vehicles (user_id)`);

    // ---------- stations ----------
    await q.query(`
      CREATE TABLE stations (
        id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        name       varchar(150) NOT NULL,
        operator   varchar(100),
        address    varchar(255) NOT NULL,
        city       varchar(80) NOT NULL,
        state      varchar(80) NOT NULL,
        location   geography(Point, 4326) NOT NULL,
        is_active  boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX idx_stations_location ON stations USING GIST (location)`);
    await q.query(`CREATE INDEX idx_stations_city ON stations (city)`);

    // ---------- chargers ----------
    await q.query(`
      CREATE TABLE chargers (
        id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        station_id           uuid NOT NULL REFERENCES stations(id) ON DELETE CASCADE,
        label                varchar(40) NOT NULL,
        connector_type       connector_type NOT NULL,
        power_kw             numeric(6,2) NOT NULL CHECK (power_kw > 0),
        price_per_kwh_paise  integer NOT NULL CHECK (price_per_kwh_paise >= 0),
        status               charger_status NOT NULL DEFAULT 'AVAILABLE',
        last_heartbeat_at    timestamptz,
        created_at           timestamptz NOT NULL DEFAULT now(),
        UNIQUE (station_id, label)
      )`);
    await q.query(`CREATE INDEX idx_chargers_station_status ON chargers (station_id, status)`);

    // ---------- reservations ----------
    await q.query(`
      CREATE TABLE reservations (
        id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id    uuid NOT NULL REFERENCES users(id),
        vehicle_id uuid NOT NULL REFERENCES vehicles(id),
        charger_id uuid NOT NULL REFERENCES chargers(id),
        start_time timestamptz NOT NULL,
        end_time   timestamptz NOT NULL,
        status     reservation_status NOT NULL DEFAULT 'PENDING',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT chk_reservation_time CHECK (end_time > start_time),
        -- the safety net: overlapping live bookings on one charger are impossible
        CONSTRAINT no_overlapping_reservations EXCLUDE USING gist (
          charger_id WITH =,
          tstzrange(start_time, end_time, '[)') WITH &&
        ) WHERE (status IN ('PENDING','CONFIRMED','ACTIVE'))
      )`);
    await q.query(`CREATE INDEX idx_reservations_user ON reservations (user_id, start_time DESC)`);
    await q.query(`CREATE INDEX idx_reservations_status_start ON reservations (status, start_time)`);

    // ---------- charging_sessions ----------
    await q.query(`
      CREATE TABLE charging_sessions (
        id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id        uuid NOT NULL REFERENCES users(id),
        vehicle_id     uuid NOT NULL REFERENCES vehicles(id),
        charger_id     uuid NOT NULL REFERENCES chargers(id),
        reservation_id uuid UNIQUE REFERENCES reservations(id),
        status         session_status NOT NULL DEFAULT 'STARTING',
        started_at     timestamptz NOT NULL DEFAULT now(),
        ended_at       timestamptz,
        energy_kwh     numeric(8,3) NOT NULL DEFAULT 0 CHECK (energy_kwh >= 0),
        cost_paise     integer NOT NULL DEFAULT 0 CHECK (cost_paise >= 0),
        created_at     timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`
      CREATE UNIQUE INDEX uq_one_live_session_per_charger
      ON charging_sessions (charger_id) WHERE status IN ('STARTING','IN_PROGRESS')`);
    await q.query(`CREATE INDEX idx_sessions_user ON charging_sessions (user_id, started_at DESC)`);

    // ---------- payments ----------
    await q.query(`
      CREATE TABLE payments (
        id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id         uuid NOT NULL REFERENCES users(id),
        session_id      uuid NOT NULL REFERENCES charging_sessions(id),
        amount_paise    integer NOT NULL CHECK (amount_paise >= 0),
        status          payment_status NOT NULL DEFAULT 'PENDING',
        provider        varchar(40) NOT NULL DEFAULT 'MOCK',
        provider_ref    varchar(120),
        idempotency_key varchar(120) NOT NULL UNIQUE,
        created_at      timestamptz NOT NULL DEFAULT now(),
        updated_at      timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX idx_payments_session ON payments (session_id)`);

    // ---------- notifications ----------
    await q.query(`
      CREATE TABLE notifications (
        id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type       varchar(60) NOT NULL,
        title      varchar(150) NOT NULL,
        body       text NOT NULL,
        is_read    boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX idx_notifications_user_unread ON notifications (user_id, is_read, created_at DESC)`);
  }

  public async down(q: QueryRunner): Promise<void> {
    for (const t of ['notifications','payments','charging_sessions','reservations','chargers','stations','vehicles','users']) {
      await q.query(`DROP TABLE IF EXISTS ${t} CASCADE`);
    }
    for (const e of ['payment_status','session_status','reservation_status','charger_status','connector_type','user_role']) {
      await q.query(`DROP TYPE IF EXISTS ${e}`);
    }
  }
}