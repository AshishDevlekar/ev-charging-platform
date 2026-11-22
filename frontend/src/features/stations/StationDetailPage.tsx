import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BatteryCharging, Plug } from 'lucide-react';
import Badge from '../../components/ui/Badge';
import type { Tone } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import Skeleton from '../../components/ui/Skeleton';
import { rupees } from '../../lib/format';
import { useFetch } from '../../lib/useFetch';
import type { ChargerStatus, StationDetail } from '../../types';
import BookingForm from './BookingForm';
import DemandCard from './DemandCard';

const STATUS_TONE: Record<ChargerStatus, Tone> = {
  AVAILABLE: 'success',
  RESERVED: 'warning',
  CHARGING: 'info',
  FAULTED: 'danger',
  OFFLINE: 'neutral',
};

export default function StationDetailPage() {
  const { id = '' } = useParams();
  const { data: station, error, loading } = useFetch<StationDetail>(`/stations/${id}`);
  const [bookingId, setBookingId] = useState<string | null>(null);

  const back = (
    <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
      <ArrowLeft size={16} /> All stations
    </Link>
  );

  if (loading && !station) {
    return (
      <div className="space-y-4">
        {back}
        <Skeleton className="h-32" />
        <Skeleton className="h-52" />
        <Skeleton className="h-24" />
      </div>
    );
  }

  if (error || !station) {
    return (
      <div className="space-y-4">
        {back}
        <EmptyState icon={<Plug size={22} />} title="Station not found" description={error} />
      </div>
    );
  }

  const available = station.chargers.filter((c) => c.status === 'AVAILABLE').length;
  const maxPower = station.chargers.reduce((m, c) => Math.max(m, c.powerKw), 0);

  return (
    <div className="space-y-6">
      {back}

      <div className="rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-900 p-6 text-white">
        <h1 className="text-2xl font-bold">{station.name}</h1>
        <p className="mt-1 text-emerald-50/90">
          {station.address}, {station.city}, {station.state}
        </p>
        <div className="mt-5 flex flex-wrap gap-3 text-sm">
          {station.operator && (
            <span className="rounded-full bg-white/15 px-3 py-1">{station.operator}</span>
          )}
          <span className="rounded-full bg-white/15 px-3 py-1">
            {available} of {station.chargers.length} chargers available
          </span>
          {maxPower > 0 && (
            <span className="rounded-full bg-white/15 px-3 py-1">Up to {maxPower} kW</span>
          )}
        </div>
      </div>

      <DemandCard stationId={station.id} />

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Chargers</h2>

        {station.chargers.length === 0 && (
          <EmptyState icon={<Plug size={22} />} title="No chargers here yet" description="An admin can add chargers to this station." />
        )}

        {station.chargers.map((c) => {
          // booking is by time slot, so a busy charger can still be booked for later
          const bookable = c.status !== 'FAULTED' && c.status !== 'OFFLINE';
          return (
            <Card key={c.id}>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
                    <BatteryCharging size={22} />
                  </span>
                  <div>
                    <p className="font-semibold">Charger {c.label}</p>
                    <p className="text-sm text-muted">
                      {c.connectorType} · {c.powerKw} kW · {rupees(c.pricePerKwhPaise)}/kWh
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone={STATUS_TONE[c.status]}>{c.status}</Badge>
                  {bookable && bookingId !== c.id && (
                    <Button size="sm" onClick={() => setBookingId(c.id)}>Book</Button>
                  )}
                </div>
              </div>
              {bookingId === c.id && <BookingForm charger={c} onClose={() => setBookingId(null)} />}
            </Card>
          );
        })}
      </section>
    </div>
  );
}