BEGIN;
INSERT INTO users (id,email,password_hash,full_name) VALUES ('00000000-0000-0000-0000-000000000001','t@t.com','x','Test');
INSERT INTO vehicles (id,user_id,make,model,plate_number,connector_type,battery_capacity_kwh)
  VALUES ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','Tata','Nexon EV','MH01AB1234','CCS2',40.5);
INSERT INTO stations (id,name,address,city,state,location)
  VALUES ('00000000-0000-0000-0000-000000000003','Test','Addr','Mumbai','Maharashtra',ST_SetSRID(ST_MakePoint(72.8777,19.0760),4326)::geography);
INSERT INTO chargers (id,station_id,label,connector_type,power_kw,price_per_kwh_paise)
  VALUES ('00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000003','A1','CCS2',30,1800);
INSERT INTO reservations (user_id,vehicle_id,charger_id,start_time,end_time,status)
  VALUES ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000004','2026-12-01 10:00+05:30','2026-12-01 11:00+05:30','CONFIRMED');
-- overlapping: this one MUST fail
INSERT INTO reservations (user_id,vehicle_id,charger_id,start_time,end_time,status)
  VALUES ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000004','2026-12-01 10:30+05:30','2026-12-01 11:30+05:30','CONFIRMED');
ROLLBACK;