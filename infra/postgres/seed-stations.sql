INSERT INTO stations (id, name, operator, address, city, state, location) VALUES
('10000000-0000-4000-8000-000000000001','Demo Station - BKC','DemoCharge','Bandra Kurla Complex','Mumbai','Maharashtra', ST_SetSRID(ST_MakePoint(72.8680,19.0690),4326)::geography),
('10000000-0000-4000-8000-000000000002','Demo Station - Andheri','DemoCharge','Andheri East','Mumbai','Maharashtra', ST_SetSRID(ST_MakePoint(72.8697,19.1136),4326)::geography),
('10000000-0000-4000-8000-000000000003','Demo Station - Powai','VoltHub','Powai','Mumbai','Maharashtra', ST_SetSRID(ST_MakePoint(72.9060,19.1176),4326)::geography),
('10000000-0000-4000-8000-000000000004','Demo Station - Juhu','VoltHub','Juhu','Mumbai','Maharashtra', ST_SetSRID(ST_MakePoint(72.8263,19.1075),4326)::geography),
('10000000-0000-4000-8000-000000000005','Demo Station - Lower Parel','DemoCharge','Lower Parel','Mumbai','Maharashtra', ST_SetSRID(ST_MakePoint(72.8250,18.9930),4326)::geography)
ON CONFLICT (id) DO NOTHING;

INSERT INTO chargers (station_id, label, connector_type, power_kw, price_per_kwh_paise, status) VALUES
('10000000-0000-4000-8000-000000000001','A1','CCS2',60,2200,'AVAILABLE'),
('10000000-0000-4000-8000-000000000001','A2','TYPE2',22,1800,'CHARGING'),
('10000000-0000-4000-8000-000000000002','A1','CCS2',30,2000,'AVAILABLE'),
('10000000-0000-4000-8000-000000000002','A2','CHADEMO',30,2000,'AVAILABLE'),
('10000000-0000-4000-8000-000000000003','B1','CCS2',120,2500,'AVAILABLE'),
('10000000-0000-4000-8000-000000000003','B2','CCS2',120,2500,'FAULTED'),
('10000000-0000-4000-8000-000000000004','A1','TYPE2',22,1700,'AVAILABLE'),
('10000000-0000-4000-8000-000000000005','A1','CCS2',50,2100,'RESERVED'),
('10000000-0000-4000-8000-000000000005','A2','TYPE2',22,1800,'AVAILABLE')
ON CONFLICT (station_id, label) DO NOTHING;