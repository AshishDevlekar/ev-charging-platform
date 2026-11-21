import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import type { NearbyStation } from '../../types';

const MUMBAI = { lat: 19.076, lng: 72.8777 }; // fallback when location is blocked
const CONNECTORS = ['', 'CCS2', 'CHADEMO', 'TYPE2', 'GBT', 'BHARAT_AC001', 'BHARAT_DC001'];

interface Result {
  key: string;
  data?: NearbyStation[];
  error?: string;
}

export default function StationsPage() {
  const [coords, setCoords] = useState(MUMBAI);
  const [usingGps, setUsingGps] = useState(false);
  const [radiusKm, setRadiusKm] = useState(6);
  const [connector, setConnector] = useState('');
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setUsingGps(true);
      },
      () => undefined, // denied: keep the Mumbai fallback
    );
  }, []);

  // one key per search, so "loading" is simply "no result for the current key yet"
  const key = `${coords.lat},${coords.lng},${radiusKm},${connector}`;

  useEffect(() => {
    let cancelled = false;
    const qs = new URLSearchParams({
      lat: String(coords.lat),
      lng: String(coords.lng),
      radiusKm: String(radiusKm),
    });
    if (connector) qs.set('connectorType', connector);

    api<NearbyStation[]>(`/stations/nearby?${qs}`, { auth: false })
      .then((data) => !cancelled && setResult({ key, data }))
      .catch((err: Error) => !cancelled && setResult({ key, error: err.message }));
    return () => { cancelled = true; };
  }, [key, coords.lat, coords.lng, radiusKm, connector]);

  const loading = result?.key !== key;
  const select = 'rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">Stations near you</h1>
        <span className="text-xs text-slate-500">
          {usingGps ? 'using your location' : 'using Mumbai (location not shared)'}
        </span>
      </div>

      <div className="flex flex-wrap gap-3">
        <select className={select} value={radiusKm} onChange={(e) => setRadiusKm(Number(e.target.value))}>
          {[2, 6, 10, 25, 50].map((r) => <option key={r} value={r}>Within {r} km</option>)}
        </select>
        <select className={select} value={connector} onChange={(e) => setConnector(e.target.value)}>
          {CONNECTORS.map((c) => <option key={c} value={c}>{c || 'Any connector'}</option>)}
        </select>
      </div>

      {loading && <p className="text-slate-400">Searching…</p>}
      {!loading && result?.error && <p className="text-red-400">{result.error}</p>}
      {!loading && result?.data?.length === 0 && (
        <p className="text-slate-400">No stations found. Try a bigger radius.</p>
      )}

      <ul className="space-y-3">
        {!loading && result?.data?.map((s) => (
          <li key={s.id}>
            <Link to={`/stations/${s.id}`}
              className="flex items-center justify-between rounded-xl bg-slate-800/60 p-4 hover:bg-slate-800">
            <div>
              <p className="font-medium">{s.name}</p>
              <p className="text-sm text-slate-400">
                {s.address}, {s.city}{s.operator ? ` · ${s.operator}` : ''}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm">{(s.distanceMeters / 1000).toFixed(1)} km</p>
              <p className={`text-xs ${s.availableChargers > 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                {s.availableChargers}/{s.totalChargers} available
              </p>
            </div>
            </Link>

          </li>
        ))}
      </ul>
    </div>
  );
}