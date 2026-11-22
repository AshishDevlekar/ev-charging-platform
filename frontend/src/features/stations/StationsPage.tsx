import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Search, Zap } from 'lucide-react';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import Select from '../../components/ui/Select';
import Skeleton from '../../components/ui/Skeleton';
import { api } from '../../lib/api';
import { CONNECTOR_TYPES } from '../../types';
import type { NearbyStation } from '../../types';
import StationsMap from './StationsMap';

const MUMBAI = { lat: 19.076, lng: 72.8777 }; // fallback when location is blocked

interface Result {
  key: string;
  data?: NearbyStation[];
  error?: string;
}

export default function StationsPage() {
  const navigate = useNavigate();
  const [coords, setCoords] = useState(MUMBAI);
  const [usingGps, setUsingGps] = useState(false);
  const [radiusKm, setRadiusKm] = useState(6);
  const [connector, setConnector] = useState('');
  const [query, setQuery] = useState('');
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
    return () => {
      cancelled = true;
    };
  }, [key, coords.lat, coords.lng, radiusKm, connector]);

  const loading = result?.key !== key;
  const all = useMemo(() => (loading ? [] : (result?.data ?? [])), [loading, result]);

  // the text box filters what the server already returned
  const stations = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter((s) =>
      `${s.name} ${s.address} ${s.city} ${s.operator ?? ''}`.toLowerCase().includes(q),
    );
  }, [all, query]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Find a charger</h1>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
          <MapPin size={14} />
          {usingGps ? 'Using your location' : 'Using Mumbai (location not shared)'}
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-52 flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, area or operator"
            aria-label="Search stations"
            className="h-10 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm text-fg outline-none placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </div>
        <Select value={radiusKm} onChange={(e) => setRadiusKm(Number(e.target.value))} aria-label="Radius">
          {[2, 6, 10, 25, 50].map((r) => (
            <option key={r} value={r}>Within {r} km</option>
          ))}
        </Select>
        <Select value={connector} onChange={(e) => setConnector(e.target.value)} aria-label="Connector type">
          <option value="">Any connector</option>
          {CONNECTOR_TYPES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </Select>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-3 lg:col-span-2">
          {loading && [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}

          {!loading && result?.error && (
            <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger-text">
              {result.error}
            </p>
          )}

          {!loading && !result?.error && stations.length === 0 && (
            <EmptyState
              icon={<Zap size={22} />}
              title="No stations found"
              description="Try a larger radius, another connector, or clear the search box."
            />
          )}

          {!loading &&
            stations.map((s) => (
              <Link
                key={s.id}
                to={`/stations/${s.id}`}
                className="block rounded-2xl border border-line bg-surface p-4 shadow-sm transition-colors hover:border-brand"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{s.name}</p>
                    <p className="mt-0.5 truncate text-sm text-muted">
                      {s.address}, {s.city}
                    </p>
                    {s.operator && <p className="mt-0.5 text-xs text-muted">{s.operator}</p>}
                  </div>
                  <p className="shrink-0 text-sm font-medium">{(s.distanceMeters / 1000).toFixed(1)} km</p>
                </div>
                <div className="mt-3">
                  {s.totalChargers === 0 ? (
                    <Badge>No chargers yet</Badge>
                  ) : (
                    <Badge tone={s.availableChargers > 0 ? 'success' : 'warning'}>
                      {s.availableChargers} of {s.totalChargers} available
                    </Badge>
                  )}
                </div>
              </Link>
            ))}
        </div>

        <div className="lg:col-span-3">
          <div className="isolate z-0 h-[360px] overflow-hidden rounded-2xl border border-line lg:sticky lg:top-24 lg:h-[calc(100vh-14rem)]">
            <StationsMap
              center={coords}
              radiusKm={radiusKm}
              stations={stations}
              onSelect={(id) => navigate(`/stations/${id}`)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}