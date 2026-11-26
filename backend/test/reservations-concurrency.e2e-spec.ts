import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';

// Must be set before AppModule is loaded. Process env wins over the .env file,
// so this can never touch your real database.
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgres://ev_user:ev_password@localhost:5432/ev_charging_test';
if (!/_test(\?|$)/.test(process.env.DATABASE_URL)) {
  throw new Error('Refusing to run e2e tests: DATABASE_URL must point to a database ending in _test');
}
process.env.NODE_ENV = 'test';

import { AppModule } from '../src/app.module';

jest.setTimeout(60000);

const PARALLEL = 10;
const hours = (h: number) => new Date(Date.now() + h * 3600000).toISOString();

describe('Reservations: concurrent booking (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;
  let stationId: string;
  const runId = Date.now().toString(36);

  async function createCharger(): Promise<string> {
    const rows = await db.query(
      `INSERT INTO chargers (station_id, label, connector_type, power_kw, price_per_kwh_paise)
       VALUES ($1, $2, 'CCS2', 22, 1800) RETURNING id`,
      [stationId, `e2e-${Math.random().toString(36).slice(2, 8)}`],
    );
    return rows[0].id;
  }

  async function createDriver(n: number) {
    const email = `e2e-${runId}-${n}-${Math.random().toString(36).slice(2, 6)}@example.com`;
    const reg = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email, password: 'Password123!', fullName: `Driver ${n}` })
      .expect(201);
    const token: string = reg.body.accessToken;
    const veh = await request(app.getHttpServer())
      .post('/vehicles')
      .set('Authorization', `Bearer ${token}`)
      .send({
        make: 'Tata',
        model: 'Nexon EV',
        plateNumber: `E2E${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        connectorType: 'CCS2',
        batteryCapacityKwh: 40,
      })
      .expect(201);
    return { token, vehicleId: veh.body.id as string, userId: reg.body.user.id as string };
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    // same pipe as main.ts, otherwise the Date transform does not run
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    db = app.get(DataSource);

    const rows = await db.query(
      `INSERT INTO stations (name, address, city, state, location, source)
       VALUES ($1, 'E2E Road', 'Mumbai', 'Maharashtra',
               ST_SetSRID(ST_MakePoint(72.8777, 19.076), 4326)::geography, 'E2E')
       RETURNING id`,
      [`E2E Station ${runId}`],
    );
    stationId = rows[0].id;
  });

  afterAll(async () => {
    if (db && stationId) {
      await db.query(
        `DELETE FROM reservations WHERE charger_id IN (SELECT id FROM chargers WHERE station_id = $1)`,
        [stationId],
      );
      await db.query(`DELETE FROM stations WHERE id = $1`, [stationId]); // chargers cascade
    }
    await app?.close();
  });

  it('the exclusion constraint exists after migrations', async () => {
    const rows = await db.query(
      `SELECT 1 FROM pg_constraint WHERE conname = 'no_overlapping_reservations'`,
    );
    expect(rows).toHaveLength(1);
  });

  it(`${PARALLEL} users book the same charger and slot at once: exactly one wins`, async () => {
    const chargerId = await createCharger();
    const drivers = await Promise.all(Array.from({ length: PARALLEL }, (_, i) => createDriver(i)));

    const responses = await Promise.all(
      drivers.map((d) =>
        request(app.getHttpServer())
          .post('/reservations')
          .set('Authorization', `Bearer ${d.token}`)
          .send({ vehicleId: d.vehicleId, chargerId, startTime: hours(2), endTime: hours(3) }),
      ),
    );

    const statuses = responses.map((r) => r.status);
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(PARALLEL - 1);

    const rows = await db.query(
      `SELECT count(*)::int AS n FROM reservations WHERE charger_id = $1 AND status = 'CONFIRMED'`,
      [chargerId],
    );
    expect(rows[0].n).toBe(1);
  });

  it('the database alone enforces it: 10 raw inserts that skip Redis and the service, one succeeds', async () => {
    const chargerId = await createCharger();
    const drivers = await Promise.all(Array.from({ length: PARALLEL }, (_, i) => createDriver(100 + i)));
    const start = hours(5);
    const end = hours(6);

    const results = await Promise.allSettled(
      drivers.map((d) =>
        db.query(
          `INSERT INTO reservations (user_id, vehicle_id, charger_id, start_time, end_time, status)
           VALUES ($1, $2, $3, $4, $5, 'CONFIRMED')`,
          [d.userId, d.vehicleId, chargerId, start, end],
        ),
      ),
    );

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const failures = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
    expect(failures).toHaveLength(PARALLEL - 1);
    for (const f of failures) expect(f.reason.code ?? f.reason.driverError?.code).toBe('23P01');
  });

  it('back-to-back slots on the same charger are both allowed', async () => {
    const chargerId = await createCharger();
    const d = await createDriver(200);
    const book = (startTime: string, endTime: string) =>
      request(app.getHttpServer())
        .post('/reservations')
        .set('Authorization', `Bearer ${d.token}`)
        .send({ vehicleId: d.vehicleId, chargerId, startTime, endTime });

    await book(hours(8), hours(9)).expect(201);
    await book(hours(9), hours(10)).expect(201); // starts exactly when the first ends
    await book(hours(8.5), hours(9.5)).expect(409); // overlaps both
  });

  it('a cancelled booking frees the slot', async () => {
    const chargerId = await createCharger();
    const d = await createDriver(300);
    const auth = { Authorization: `Bearer ${d.token}` };
    const body = { vehicleId: d.vehicleId, chargerId, startTime: hours(12), endTime: hours(13) };

    const first = await request(app.getHttpServer()).post('/reservations').set(auth).send(body).expect(201);
    await request(app.getHttpServer()).post('/reservations').set(auth).send(body).expect(409);
    await request(app.getHttpServer()).patch(`/reservations/${first.body.id}/cancel`).set(auth).expect(200);
    await request(app.getHttpServer()).post('/reservations').set(auth).send(body).expect(201);
  });
});