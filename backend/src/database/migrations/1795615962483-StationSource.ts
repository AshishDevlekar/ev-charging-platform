import { MigrationInterface, QueryRunner } from 'typeorm';

export class StationSource1795600000000 implements MigrationInterface {
  name = 'StationSource1795600000000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE stations ADD COLUMN source varchar(20) NOT NULL DEFAULT 'DEMO'`);
    await q.query(`ALTER TABLE stations ADD COLUMN external_id varchar(64)`);
    // re-running an import updates rows instead of duplicating them
    await q.query(`
      CREATE UNIQUE INDEX uq_stations_source_external
      ON stations (source, external_id) WHERE external_id IS NOT NULL`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX IF EXISTS uq_stations_source_external`);
    await q.query(`ALTER TABLE stations DROP COLUMN external_id`);
    await q.query(`ALTER TABLE stations DROP COLUMN source`);
  }
}