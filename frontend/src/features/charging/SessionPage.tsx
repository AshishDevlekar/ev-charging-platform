import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import { API_URL, api, refreshAccessToken, tokenStore } from '../../lib/api';
import { rupees } from '../../lib/format';
import { useFetch } from '../../lib/useFetch';
import type { ChargingSession, Payment } from '../../types';


interface Reading {
  powerKw: number;
  energyKwh: number;
  costPaise: number;
}

const PAYMENT_STYLE: Record<Payment['status'], string> = {
  PENDING: 'text-amber-400',
  SUCCEEDED: 'text-emerald-400',
  FAILED: 'text-red-400',
  REFUNDED: 'text-slate-300',
};

export default function SessionPage() {
  const { id = '' } = useParams();
  const { data: session, error, loading, reload } = useFetch<ChargingSession>(`/sessions/${id}`);
  const { data: payments, reload: reloadPayments } = useFetch<Payment[]>('/payments');
  const [reading, setReading] = useState<Reading | null>(null);
  const [connected, setConnected] = useState(false);
  const [stopError, setStopError] = useState<string | null>(null);
  const [stopping, setStopping] = useState(false);

  // live updates: authenticate at connect, then join this session's room
  useEffect(() => {
    const socket = io(`${API_URL}/charging`, {
      auth: (cb) => cb({ token: tokenStore.get() }),
    });
    // if the server rejects an expired token, refresh it and reconnect
    socket.on('auth_error', async () => {
      if (await refreshAccessToken()) socket.connect();
    });
    socket.on('connect', () => {
      setConnected(true);
      socket.emit('subscribe', { sessionId: id });
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('telemetry', (t: Reading) => setReading(t));
    socket.on('ended', () => reload());
    socket.on('payment', () => reloadPayments());
    return () => {
      socket.disconnect();
    };
  }, [id, reload, reloadPayments]);

  async function stop() {
    setStopError(null);
    setStopping(true);
    try {
      await api(`/sessions/${id}/stop`, { method: 'POST' });
      reload();
      reloadPayments();
    } catch (err) {
      setStopError(err instanceof Error ? err.message : 'Could not stop');
    } finally {
      setStopping(false);
    }
  }

  if (loading && !session) return <p className="text-slate-400">Loading…</p>;
  if (error) return <p className="text-red-400">{error}</p>;
  if (!session) return null;

  const running = session.status === 'IN_PROGRESS';
  // while running show the live socket numbers; afterwards show the final saved ones
  const energy = running ? (reading?.energyKwh ?? session.energyKwh) : session.energyKwh;
  const cost = running ? (reading?.costPaise ?? session.costPaise) : session.costPaise;
  const payment = payments?.find((p) => p.sessionId === session.id);

  return (
    <div className="space-y-6">
      <Link to="/reservations" className="text-sm text-slate-400 hover:text-white">← My reservations</Link>

      <div className="flex items-center gap-3">
        <h1 className="text-xl font-semibold">Charging session</h1>
        <span className="rounded-full bg-slate-700 px-3 py-1 text-xs">{session.status}</span>
        {running && (
          <span className={`text-xs ${connected ? 'text-emerald-400' : 'text-amber-400'}`}>
            {connected ? '● live' : '○ reconnecting…'}
          </span>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-slate-800/60 p-6">
          <p className="text-sm text-slate-400">Energy</p>
          <p className="text-4xl font-bold text-emerald-400">{energy.toFixed(2)}</p>
          <p className="text-sm text-slate-400">kWh</p>
        </div>
        <div className="rounded-2xl bg-slate-800/60 p-6">
          <p className="text-sm text-slate-400">Cost</p>
          <p className="text-4xl font-bold">{rupees(cost)}</p>
        </div>
        <div className="rounded-2xl bg-slate-800/60 p-6">
          <p className="text-sm text-slate-400">Power</p>
          <p className="text-4xl font-bold">{running ? (reading?.powerKw ?? '–') : '–'}</p>
          <p className="text-sm text-slate-400">kW</p>
        </div>
      </div>

      {running && (
        <button onClick={stop} disabled={stopping}
          className="rounded-lg bg-red-500 px-5 py-2 font-semibold text-white hover:bg-red-400 disabled:opacity-50">
          {stopping ? 'Stopping…' : 'Stop charging'}
        </button>
      )}
      {stopError && <p className="rounded-lg bg-red-500/10 p-2 text-sm text-red-400">{stopError}</p>}

      {session.status === 'COMPLETED' && (
        <div className="rounded-xl bg-slate-800/60 p-4">
          <p className="text-sm text-slate-400">Payment</p>
          {payment ? (
            <p className={`font-medium ${PAYMENT_STYLE[payment.status]}`}>
              {payment.status} · {rupees(payment.amountPaise)}
            </p>
          ) : (
            <p className="text-slate-400">Processing…</p>
          )}
        </div>
      )}
    </div>
  );
}