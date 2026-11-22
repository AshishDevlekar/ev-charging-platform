import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Skeleton from '../../components/ui/Skeleton';
import { api } from '../../lib/api';
import { useToast } from '../../lib/toast-context';
import { useFetch } from '../../lib/useFetch';
import type { Charger, Vehicle } from '../../types';

const DURATIONS = [15, 30, 60, 120];

// <input type="datetime-local"> wants local time as YYYY-MM-DDTHH:mm
function toLocalInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export default function BookingForm({ charger, onClose }: { charger: Charger; onClose: () => void }) {
  const navigate = useNavigate();
  const { toast } = useToast();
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
      toast(`Charger ${charger.label} booked`, 'success');
      navigate('/reservations');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed');
    } finally {
      setBusy(false);
    }
  }

  if (loading && !vehicles) return <Skeleton className="mt-4 h-24" />;

  if (compatible.length === 0) {
    return (
      <p className="mt-4 rounded-lg bg-warning-soft p-3 text-sm text-warning-text">
        None of your vehicles use {charger.connectorType}.{' '}
        <Link to="/vehicles" className="font-medium underline">Add a vehicle</Link>
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-3">
      <div className="space-y-1.5">
        <label className="text-sm font-medium" htmlFor={`veh-${charger.id}`}>Vehicle</label>
        <Select id={`veh-${charger.id}`} className="w-full" value={selected} onChange={(e) => setVehicleId(e.target.value)}>
          {compatible.map((v) => (
            <option key={v.id} value={v.id}>{v.make} {v.model} ({v.plateNumber})</option>
          ))}
        </Select>
      </div>
      <Input label="Start time" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} required />
      <div className="space-y-1.5">
        <label className="text-sm font-medium" htmlFor={`dur-${charger.id}`}>Duration</label>
        <Select id={`dur-${charger.id}`} className="w-full" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
          {DURATIONS.map((m) => (
            <option key={m} value={m}>{m} minutes</option>
          ))}
        </Select>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger-text sm:col-span-3">
          {error}
        </p>
      )}

      <div className="flex gap-2 sm:col-span-3">
        <Button type="submit" loading={busy}>Confirm booking</Button>
        <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
      </div>
    </form>
  );
}