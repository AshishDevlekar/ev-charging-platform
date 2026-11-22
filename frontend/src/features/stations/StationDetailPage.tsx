import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useFetch } from '../../lib/useFetch';
import { rupees } from '../../lib/format';
import type { ChargerStatus, StationDetail } from '../../types';
import BookingForm from './BookingForm';
import DemandCard from './DemandCard';

const BADGE: Record<ChargerStatus, string> = {
  AVAILABLE: 'bg-emerald-500/15 text-emerald-400',
  RESERVED: 'bg-amber-500/15 text-amber-400',
  CHARGING: 'bg-sky-500/15 text-sky-400',
  FAULTED: 'bg-red-500/15 text-red-400',
  OFFLINE: 'bg-slate-500/15 text-slate-400',
};

export default function StationDetailPage() {
  const { id = '' } = useParams();
  const { data: station, error, loading } = useFetch<StationDetail>(`/stations/${id}`);
  const [bookingId, setBookingId] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <Link to="/" className="text-sm text-slate-400 hover:text-white">← All stations</Link>

      {loading && !station && <p className="text-slate-400">Loading…</p>}
      {error && <p className="text-red-400">{error}</p>}

      {station && (
        <>
          <div>
            <h1 className="text-xl font-semibold">{station.name}</h1>
            <p className="text-sm text-slate-400">
              {station.address}, {station.city}, {station.state}
              {station.operator ? ` · ${station.operator}` : ''}
            </p>
          </div>

          <DemandCard stationId={station.id} />

          {station.chargers.length === 0 && <p className="text-slate-400">No chargers at this station yet.</p>}

          <ul className="space-y-3">
            {station.chargers.map((c) => {
              // booking is by time slot, so a busy charger can still be booked for later
              const bookable = c.status !== 'FAULTED' && c.status !== 'OFFLINE';
              return (
                <li key={c.id} className="rounded-xl bg-slate-800/60 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-medium">Charger {c.label}</p>
                      <p className="text-sm text-slate-400">
                        {c.connectorType} · {c.powerKw} kW · {rupees(c.pricePerKwhPaise)}/kWh
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`rounded-full px-3 py-1 text-xs ${BADGE[c.status]}`}>{c.status}</span>
                      {bookable && bookingId !== c.id && (
                        <button onClick={() => setBookingId(c.id)}
                          className="rounded-lg bg-emerald-500 px-3 py-1.5 text-sm font-semibold text-slate-900 hover:bg-emerald-400">
                          Book
                        </button>
                      )}
                    </div>
                  </div>
                  {bookingId === c.id && <BookingForm charger={c} onClose={() => setBookingId(null)} />}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}