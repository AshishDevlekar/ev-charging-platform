import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarCheck, Clock, Zap } from 'lucide-react';
import Badge from '../../components/ui/Badge';
import type { Tone } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import Skeleton from '../../components/ui/Skeleton';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import { useToast } from '../../lib/toast-context';
import { useFetch } from '../../lib/useFetch';
import type { ChargingSession, Reservation, ReservationStatus, Vehicle } from '../../types';

const TONE: Record<ReservationStatus, Tone> = {
  PENDING: 'warning',
  CONFIRMED: 'success',
  ACTIVE: 'info',
  COMPLETED: 'neutral',
  CANCELLED: 'neutral',
  EXPIRED: 'neutral',
  NO_SHOW: 'danger',
};

type Filter = 'upcoming' | 'past' | 'all';
const LIVE: ReservationStatus[] = ['PENDING', 'CONFIRMED', 'ACTIVE'];

const fmt = (iso: string) =>
  new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

export default function ReservationsPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { data: reservations, error, loading, reload } = useFetch<Reservation[]>('/reservations');
  const { data: vehicles } = useFetch<Vehicle[]>('/vehicles');
  const { data: sessions } = useFetch<ChargingSession[]>('/sessions');
  const [filter, setFilter] = useState<Filter>('upcoming');

  const vehicleName = (id: string) => {
    const v = vehicles?.find((x) => x.id === id);
    return v ? `${v.make} ${v.model}` : 'Vehicle';
  };
  const sessionFor = (reservationId: string) =>
    sessions?.find((s) => s.reservationId === reservationId);

  const shown = (reservations ?? [])
    .filter((r) =>
      filter === 'all' ? true : filter === 'upcoming' ? LIVE.includes(r.status) : !LIVE.includes(r.status),
    )
    .sort((a, b) =>
      filter === 'past'
        ? b.startTime.localeCompare(a.startTime)
        : a.startTime.localeCompare(b.startTime),
    );

  async function cancel(id: string) {
    try {
      await api(`/reservations/${id}/cancel`, { method: 'PATCH' });
      toast('Reservation cancelled', 'success');
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not cancel', 'error');
    }
  }

  async function startCharging(reservationId: string) {
    try {
      const session = await api<ChargingSession>('/sessions', {
        method: 'POST',
        body: { reservationId },
      });
      navigate(`/sessions/${session.id}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not start charging', 'error');
    }
  }

  const tab = (active: boolean) =>
    cn(
      'rounded-md px-4 py-1.5 text-sm font-medium transition-colors',
      active ? 'bg-surface text-fg shadow-sm' : 'text-muted hover:text-fg',
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">My reservations</h1>
          <p className="mt-1 text-sm text-muted">You can start charging up to 15 minutes before your slot.</p>
        </div>
        <div className="flex rounded-lg bg-surface-2 p-1">
          {(['upcoming', 'past', 'all'] as Filter[]).map((f) => (
            <button key={f} className={tab(filter === f)} onClick={() => setFilter(f)}>
              {f[0].toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger-text">{error}</p>
      )}
      {loading && !reservations && [0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}

      {reservations && shown.length === 0 && (
        <EmptyState
          icon={<CalendarCheck size={22} />}
          title={filter === 'upcoming' ? 'No upcoming reservations' : 'Nothing here'}
          description="Find a station and book a charger to see it here."
        >
          <Link to="/"><Button>Find a station</Button></Link>
        </EmptyState>
      )}

      <div className="space-y-3">
        {shown.map((r) => {
          const session = sessionFor(r.id);
          return (
            <Card key={r.id} className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
                  <Clock size={20} />
                </span>
                <div>
                  <p className="font-semibold">{vehicleName(r.vehicleId)}</p>
                  <p className="text-sm text-muted">{fmt(r.startTime)} → {fmt(r.endTime)}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={TONE[r.status]}>{r.status.replace('_', ' ')}</Badge>
                {r.status === 'CONFIRMED' && (
                  <>
                    <Button size="sm" onClick={() => startCharging(r.id)}>
                      <Zap size={14} /> Start charging
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => cancel(r.id)}>Cancel</Button>
                  </>
                )}
                {session && (
                  <Link to={`/sessions/${session.id}`}>
                    <Button size="sm" variant="secondary">
                      {r.status === 'ACTIVE' ? 'Watch live' : 'View session'}
                    </Button>
                  </Link>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}