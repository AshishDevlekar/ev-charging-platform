import { useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { CONNECTOR_TYPES } from '../../types';
import type { ConnectorType, Vehicle } from '../../types';

const field =
  'rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 outline-none focus:border-emerald-400';

export default function VehiclesPage() {
  const { data: vehicles, error, loading, reload } = useFetch<Vehicle[]>('/vehicles');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [plate, setPlate] = useState('');
  const [connector, setConnector] = useState<ConnectorType>('CCS2');
  const [battery, setBattery] = useState('40');
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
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
      setMake('');
      setModel('');
      setPlate('');
      reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not add vehicle');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setFormError(null);
    try {
      await api(`/vehicles/${id}`, { method: 'DELETE' });
      reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not delete vehicle');
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">My vehicles</h1>

      <form onSubmit={add} className="grid gap-3 rounded-xl bg-slate-800/60 p-4 sm:grid-cols-2">
        <input className={field} placeholder="Make (e.g. Tata)" value={make}
          onChange={(e) => setMake(e.target.value)} required maxLength={60} />
        <input className={field} placeholder="Model (e.g. Nexon EV)" value={model}
          onChange={(e) => setModel(e.target.value)} required maxLength={60} />
        <input className={field} placeholder="Plate (e.g. MH01AB1234)" value={plate}
          onChange={(e) => setPlate(e.target.value)} required />
        <select className={field} value={connector}
          onChange={(e) => setConnector(e.target.value as ConnectorType)}>
          {CONNECTOR_TYPES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <input className={field} type="number" step="0.1" min="1" max="300" placeholder="Battery kWh"
          value={battery} onChange={(e) => setBattery(e.target.value)} required />
        <button disabled={busy}
          className="rounded-lg bg-emerald-500 px-3 py-2 text-sm font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-50">
          {busy ? 'Adding…' : 'Add vehicle'}
        </button>
        {formError && (
          <p className="rounded-lg bg-red-500/10 p-2 text-sm text-red-400 sm:col-span-2">{formError}</p>
        )}
      </form>

      {loading && !vehicles && <p className="text-slate-400">Loading…</p>}
      {error && <p className="text-red-400">{error}</p>}
      {vehicles?.length === 0 && <p className="text-slate-400">No vehicles yet. Add one above.</p>}

      <ul className="space-y-3">
        {vehicles?.map((v) => (
          <li key={v.id} className="flex items-center justify-between rounded-xl bg-slate-800/60 p-4">
            <div>
              <p className="font-medium">{v.make} {v.model}</p>
              <p className="text-sm text-slate-400">
                {v.plateNumber} · {v.connectorType} · {v.batteryCapacityKwh} kWh
              </p>
            </div>
            <button onClick={() => remove(v.id)}
              className="rounded-lg bg-slate-700 px-3 py-1.5 text-sm hover:bg-red-500/30">
              Delete
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}