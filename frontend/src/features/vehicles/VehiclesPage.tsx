import { useState } from 'react';
import type { FormEvent } from 'react';
import { Car, Trash2 } from 'lucide-react';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Skeleton from '../../components/ui/Skeleton';
import { api } from '../../lib/api';
import { useToast } from '../../lib/toast-context';
import { useFetch } from '../../lib/useFetch';
import { CONNECTOR_TYPES } from '../../types';
import type { ConnectorType, Vehicle } from '../../types';

export default function VehiclesPage() {
  const { toast } = useToast();
  const { data: vehicles, error, loading, reload } = useFetch<Vehicle[]>('/vehicles');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [plate, setPlate] = useState('');
  const [connector, setConnector] = useState<ConnectorType>('CCS2');
  const [battery, setBattery] = useState('40');
  const [busy, setBusy] = useState(false);

  async function add(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/vehicles', {
        method: 'POST',
        body: {
          make,
          model,
          plateNumber: plate,
          connectorType: connector,
          batteryCapacityKwh: Number(battery),
        },
      });
      toast(`${make} ${model} added`, 'success');
      setMake('');
      setModel('');
      setPlate('');
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not add vehicle', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove(v: Vehicle) {
    if (!window.confirm(`Delete ${v.make} ${v.model} (${v.plateNumber})?`)) return;
    try {
      await api(`/vehicles/${v.id}`, { method: 'DELETE' });
      toast('Vehicle deleted', 'success');
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete vehicle', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">My vehicles</h1>
        <p className="mt-1 text-sm text-muted">Chargers are matched to your vehicle's connector type.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2 lg:self-start">
          <h2 className="mb-4 font-semibold">Add a vehicle</h2>
          <form onSubmit={add} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Input label="Make" placeholder="Tata" value={make} onChange={(e) => setMake(e.target.value)} required maxLength={60} />
              <Input label="Model" placeholder="Nexon EV" value={model} onChange={(e) => setModel(e.target.value)} required maxLength={60} />
            </div>
            <Input label="Plate number" placeholder="MH01AB1234" value={plate} onChange={(e) => setPlate(e.target.value)} required />
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="connector" className="text-sm font-medium">Connector</label>
                <Select id="connector" className="w-full" value={connector} onChange={(e) => setConnector(e.target.value as ConnectorType)}>
                  {CONNECTOR_TYPES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </Select>
              </div>
              <Input label="Battery (kWh)" type="number" step="0.1" min="1" max="300" value={battery} onChange={(e) => setBattery(e.target.value)} required />
            </div>
            <Button type="submit" loading={busy} className="w-full">Add vehicle</Button>
          </form>
        </Card>

        <div className="space-y-3 lg:col-span-3">
          {loading && !vehicles && [0, 1].map((i) => <Skeleton key={i} className="h-24" />)}
          {error && (
            <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger-text">{error}</p>
          )}
          {vehicles?.length === 0 && (
            <EmptyState icon={<Car size={22} />} title="No vehicles yet" description="Add your first vehicle to start booking chargers." />
          )}
          {vehicles?.map((v) => (
            <Card key={v.id} className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
                  <Car size={22} />
                </span>
                <div>
                  <p className="font-semibold">{v.make} {v.model}</p>
                  <p className="mt-0.5 text-sm text-muted">{v.plateNumber}</p>
                  <div className="mt-2 flex gap-2">
                    <Badge tone="brand">{v.connectorType}</Badge>
                    <Badge>{v.batteryCapacityKwh} kWh</Badge>
                  </div>
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => remove(v)} aria-label={`Delete ${v.make} ${v.model}`}>
                <Trash2 size={16} />
              </Button>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}