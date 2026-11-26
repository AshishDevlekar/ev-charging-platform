import { config } from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';

config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../../.env') });

const SCOPES = {
  maharashtra: { name: 'Maharashtra', area: `area["ISO3166-2"="IN-MH"]->.a;` },
  india: { name: 'India', area: `area["ISO3166-1"="IN"][admin_level=2]->.a;` },
};
const scope = SCOPES[process.argv[2] ?? 'maharashtra'];
if (!scope) {
  console.error('Usage: node scripts/import-osm.mjs [maharashtra|india]');
  process.exit(1);
}

// OSM socket tag -> our connector type, and the default power when the tag has none
const SOCKETS = [
  { tag: 'socket:type2_combo', type: 'CCS2', defaultKw: 30 },
  { tag: 'socket:chademo', type: 'CHADEMO', defaultKw: 30 },
  { tag: 'socket:type2', type: 'TYPE2', defaultKw: 7.4 },
  { tag: 'socket:gb_dc', type: 'GBT', defaultKw: 30 },
];
const DEFAULT_PRICE_PAISE = 1800; // placeholder, real prices are not in OSM

const query = `[out:json][timeout:120];nwr["amenity"="charging_station"](18.4,72.7,19.4,74.1);out center tags;`;
console.log(`Fetching charging stations for ${scope.name} from OpenStreetMap...`);

const SERVERS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

let res;
for (let attempt = 1; attempt <= 6; attempt++) {
  const server = SERVERS[(attempt - 1) % SERVERS.length];
  try {
    console.log(`Attempt ${attempt}: ${server}`);
    res = await fetch(server, {
      method: 'POST',
      headers: { 'User-Agent': 'ev-charging-platform-student-project/1.0' },
      body: new URLSearchParams({ data: query }),
    });
    if (res.ok) break;
    console.log(`  -> status ${res.status}, retrying in 20s...`);
  } catch (e) {
    console.log(`  -> network error (${e.message}), retrying in 20s...`);
    res = undefined;
  }
  await new Promise((r) => setTimeout(r, 20000));
}
if (!res || !res.ok) {
  console.error('All Overpass servers failed. Try again in a few minutes.');
  process.exit(1);
}
if (!res.ok) {
  console.error(`Overpass answered ${res.status}. Wait a minute and retry, or try "maharashtra".`);
  process.exit(1);
}
const json = await res.json();
if (json.remark) console.log('Overpass remark:', json.remark);
const { elements } = json;
console.log(`Received ${elements.length} elements`);

const cut = (s, n) => (s ? String(s).slice(0, n) : s);
const kw = (v) => {
  const m = /([\d.]+)\s*(k?w)/i.exec(v ?? '');
  if (!m) return null;
  const n = parseFloat(m[1]);
  return m[2].toLowerCase() === 'kw' ? n : n / 1000;
};

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

let stations = 0, chargers = 0, skipped = 0;
for (const el of elements) {
  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  const t = el.tags ?? {};
  if (lat == null || lng == null) { skipped++; continue; }

  const address =
    [t['addr:housenumber'], t['addr:street'], t['addr:suburb']].filter(Boolean).join(' ') || 'Address not listed';

  const { rows } = await db.query(
    `INSERT INTO stations (name, operator, address, city, state, location, source, external_id)
     VALUES ($1,$2,$3,$4,$5, ST_SetSRID(ST_MakePoint($6::float8,$7::float8),4326)::geography, 'OSM', $8)
     ON CONFLICT (source, external_id) WHERE external_id IS NOT NULL
     DO UPDATE SET name = EXCLUDED.name, operator = EXCLUDED.operator, address = EXCLUDED.address,
                   city = EXCLUDED.city, state = EXCLUDED.state, location = EXCLUDED.location
     RETURNING id`,
    [
      cut(t.name ?? t.brand ?? t.operator ?? 'EV charging station', 150),
      cut(t.operator ?? t.brand ?? null, 100),
      cut(address, 255),
      cut(t['addr:city'] ?? t['addr:district'] ?? 'Unknown', 80),
      cut(t['addr:state'] ?? (scope.name === 'India' ? 'India' : scope.name), 80),
      lng, lat,
      `${el.type}/${el.id}`,
    ],
  );
  stations++;

  for (const s of SOCKETS) {
    if (!t[s.tag] || t[s.tag] === 'no') continue;
    const power = kw(t[`${s.tag}:output`]) ?? s.defaultKw;
    const r = await db.query(
      `INSERT INTO chargers (station_id, label, connector_type, power_kw, price_per_kwh_paise)
       VALUES ($1,$2,$3::connector_type,$4,$5) ON CONFLICT (station_id, label) DO NOTHING`,
      [rows[0].id, s.type, s.type, Math.min(Math.max(power, 0.1), 1000), DEFAULT_PRICE_PAISE],
    );
    chargers += r.rowCount ?? 0;
  }
}

await db.end();
console.log(`Done. Stations upserted: ${stations}, chargers created: ${chargers}, skipped (no location): ${skipped}`);