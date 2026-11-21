BEGIN;
ALTER TABLE chargers DROP CONSTRAINT chargers_station_id_fkey;
UPDATE chargers
  SET station_id = regexp_replace(station_id::text, '^10000000-0000-0000-0000-', '10000000-0000-4000-8000-')::uuid
  WHERE station_id::text LIKE '10000000-0000-0000-0000-%';
UPDATE stations
  SET id = regexp_replace(id::text, '^10000000-0000-0000-0000-', '10000000-0000-4000-8000-')::uuid
  WHERE id::text LIKE '10000000-0000-0000-0000-%';
ALTER TABLE chargers
  ADD CONSTRAINT chargers_station_id_fkey FOREIGN KEY (station_id) REFERENCES stations(id) ON DELETE CASCADE;
COMMIT;