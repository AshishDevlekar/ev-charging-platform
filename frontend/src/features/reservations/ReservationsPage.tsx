import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import type { ChargingSession, Reservation, ReservationStatus, Vehicle } from '../../types';

const BADGE: Record<ReservationStatus, string> = {
  PENDING: 'bg-amber-500/15 text-amber-400',
  CONFIRMED: 'bg-emerald-500/15 text-emerald-400',
  ACTIVE: 'bg-sky-500/15 text-sky-400',
  COMPLETED: 'bg-slate-500/15 text-slate-300',
  CANCELLED: 'bg-slate-500/15 text-slate-400',
  EXPIRED: 'bg-slate-500/15 text-slate-400',
  NO_SHOW: 'bg-red-500/15 text-red-400',
};

const fmt = (iso: string) =>
  new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

export default function ReservationsPage() {
  const navigate = useNavigate();
  const { data: reservations, error, loading, reload } = useFetch<Reservation[]>('/reservations');
  const { data: vehicles } = useFetch<Vehicle[]>('/vehicles');
  const { data: sessions } = useFetch<ChargingSession[]>('/sessions');
  const [message, setMessage] = useState<string | null>(null);

  const vehicleName = (id: string) => {
    const v = vehicles?.find((x) => x.id === id);
    return v ? `${v.make} ${v.model}` : 'Vehicle';
  };
  const sessionFor = (reservationId: string) =>
    sessions?.find((s) => s.reservationId === reservationId);

  async function cancel(id: string) {
    setMessage(null);
    try {
      await api(`/reservations/${id}/cancel`, { method: 'PATCH' });
      reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not cancel');
    }
  }

  async function startCharging(reservationId: string) {
    setMessage(null);
    try {
      const session = await api<ChargingSession>('/sessions', {
        method: 'POST',
        body: { reservationId },
      });
      navigate(`/sessions/${session.id}`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not start charging');
    }
  }

  const btn = 'rounded-lg px-3 py-1.5 text-sm';

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">My reservations</h1>

      {message && <p className="rounded-lg bg-red-500/10 p-2 text-sm text-red-400">{message}</p>}
      {loading && !reservations && <p className="text-slate-400">Loading…</p>}
      {error && <p className="text-red-400">{error}</p>}
      {reservations?.length === 0 && (
        <p className="text-slate-400">
          No reservations yet. <Link to="/" className="underline">Find a station</Link>
        </p>
      )}

      <ul className="space-y-3">
        {reservations?.map((r) => {
          const session = sessionFor(r.id);
          return (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-800/60 p-4">
              <div>
                <p className="font-medium">{vehicleName(r.vehicleId)}</p>
                <p className="text-sm text-slate-400">{fmt(r.startTime)} → {fmt(r.endTime)}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-3 py-1 text-xs ${BADGE[r.status]}`}>{r.status}</span>
                {r.status === 'CONFIRMED' && (
                  <>
                    <button onClick={() => startCharging(r.id)}
                      className={`${btn} bg-emerald-500 font-semibold text-slate-900 hover:bg-emerald-400`}>
                      Start charging
                    </button>
                    <button onClick={() => cancel(r.id)} className={`${btn} bg-slate-700 hover:bg-red-500/30`}>
                      Cancel
                    </button>
                  </>
                )}
                {session && (
                  <Link to={`/sessions/${session.id}`} className={`${btn} bg-slate-700 hover:bg-slate-600`}>
                    {r.status === 'ACTIVE' ? 'Watch live' : 'View session'}
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}