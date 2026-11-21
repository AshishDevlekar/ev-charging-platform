import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import type { Charger, Vehicle } from '../../types';

const DURATIONS = [15, 30, 60, 120];

// <input type="datetime-local"> wants local time as YYYY-MM-DDTHH:mm
function toLocalInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

const field =
  'rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 outline-none focus:border-emerald-400';

export default function BookingForm({ charger, onClose }: { charger: Charger; onClose: () => void }) {
  const navigate = useNavigate();
  const { data: vehicles, loading } = useFetch<Vehicle[]>('/vehicles');
  const [vehicleId, setVehicleId] = useState('');
  const [start, setStart] = useState(() => toLocalInput(new Date(Date.now() + 20 * 60000)));
  const [minutes, setMinutes] = useState(30);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // only vehicles whose connector fits this charger can book it
  const compatible = (vehicles ?? []).filter((v) => v.connectorType === charger.connectorType);
  const selected = vehicleId || compatible[0]?.id || '';

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const startDate = new Date(start);
      const endDate = new Date(startDate.getTime() + minutes * 60000);
      await api('/reservations', {
        method: 'POST',
        body: {
          vehicleId: selected,
          chargerId: charger.id,
          startTime: startDate.toISOString(),
          endTime: endDate.toISOString(),
        },
      });
      navigate('/reservations');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed');
    } finally {
      setBusy(false);
    }
  }

  if (loading && !vehicles) return <p className="mt-3 text-sm text-slate-400">Loading…</p>;

  if (compatible.length === 0) {
    return (
      <p className="mt-3 text-sm text-amber-400">
        None of your vehicles use {charger.connectorType}.{' '}
        <Link to="/vehicles" className="underline">Add a vehicle</Link>
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="mt-3 grid gap-3 border-t border-slate-700 pt-3 sm:grid-cols-3">
      <select className={field} value={selected} onChange={(e) => setVehicleId(e.target.value)}>
        {compatible.map((v) => (
          <option key={v.id} value={v.id}>{v.make} {v.model} ({v.plateNumber})</option>
        ))}
      </select>
      <input className={field} type="datetime-local" value={start}
        onChange={(e) => setStart(e.target.value)} required />
      <select className={field} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
        {DURATIONS.map((m) => <option key={m} value={m}>{m} minutes</option>)}
      </select>

      {error && <p className="rounded-lg bg-red-500/10 p-2 text-sm text-red-400 sm:col-span-3">{error}</p>}

      <div className="flex gap-2 sm:col-span-3">
        <button disabled={busy}
          className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-50">
          {busy ? 'Booking…' : 'Confirm booking'}
        </button>
        <button type="button" onClick={onClose}
          className="rounded-lg bg-slate-700 px-4 py-2 text-sm hover:bg-slate-600">Cancel</button>
      </div>
    </form>
  );
}