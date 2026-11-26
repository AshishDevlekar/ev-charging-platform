import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import { ArrowLeft, CheckCircle2, CircleDashed, Loader2, XCircle } from 'lucide-react';
import Badge from '../../components/ui/Badge';
import type { Tone } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import ProgressRing from '../../components/ui/ProgressRing';
import Skeleton from '../../components/ui/Skeleton';
import { API_URL, api, refreshAccessToken, tokenStore } from '../../lib/api';
import { rupees } from '../../lib/format';
import { useToast } from '../../lib/toast-context';
import { useFetch } from '../../lib/useFetch';
import type { ChargingSession, Payment, Vehicle } from '../../types';

interface Reading {
  powerKw: number;
  energyKwh: number;
  costPaise: number;
}

const STATUS_TONE: Record<ChargingSession['status'], Tone> = {
  STARTING: 'warning',
  IN_PROGRESS: 'info',
  COMPLETED: 'success',
  FAILED: 'danger',
  INTERRUPTED: 'danger',
};

export default function SessionPage() {
  const { id = '' } = useParams();
  const { toast } = useToast();
  const { data: session, error, loading, reload } = useFetch<ChargingSession>(`/sessions/${id}`);
  const { data: payments, reload: reloadPayments } = useFetch<Payment[]>('/payments');
  const { data: vehicles } = useFetch<Vehicle[]>('/vehicles');
  const [reading, setReading] = useState<Reading | null>(null);
  const [connected, setConnected] = useState(false);
  const [stopping, setStopping] = useState(false);

  // live updates: authenticate at connect, then join this session's room
  useEffect(() => {
    const socket = io(`${API_URL}/charging`, {
      auth: (cb) => cb({ token: tokenStore.get() }),
    });
    socket.on('connect', () => {
      setConnected(true);
      socket.emit('subscribe', { sessionId: id });
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('auth_error', async () => {
      if (await refreshAccessToken()) socket.connect();
    });
    socket.on('telemetry', (t: Reading) => setReading(t));
    socket.on('ended', () => reload());
    socket.on('payment', (p: { status: string }) => {
      reloadPayments();
      if (p.status === 'SUCCEEDED') toast('Payment successful', 'success');
      if (p.status === 'FAILED') toast('Payment failed', 'error');
    });
    return () => {
      socket.disconnect();
    };
  }, [id, reload, reloadPayments, toast]);

  async function stop() {
    setStopping(true);
    try {
      await api(`/sessions/${id}/stop`, { method: 'POST' });
      reload();
      reloadPayments();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not stop', 'error');
    } finally {
      setStopping(false);
    }
  }

  const back = (
    <Link to="/reservations" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
      <ArrowLeft size={16} /> My reservations
    </Link>
  );

  if (loading && !session) {
    return (
      <div className="space-y-4">
        {back}
        <Skeleton className="h-96" />
      </div>
    );
  }
  if (error || !session) {
    return (
      <div className="space-y-4">
        {back}
        <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger-text">
          {error ?? 'Session not found'}
        </p>
      </div>
    );
  }

  const running = session.status === 'IN_PROGRESS';
  // while running show the live socket numbers; afterwards show the final saved ones
  const energy = running ? (reading?.energyKwh ?? session.energyKwh) : session.energyKwh;
  const cost = running ? (reading?.costPaise ?? session.costPaise) : session.costPaise;
  const vehicle = vehicles?.find((v) => v.id === session.vehicleId);
  const percent = vehicle ? (energy / vehicle.batteryCapacityKwh) * 100 : 0;
  const payment = payments?.find((p) => p.sessionId === session.id);
  const finished = session.status === 'COMPLETED';

  return (
    <div className="space-y-6">
      {back}

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">Charging session</h1>
        <Badge tone={STATUS_TONE[session.status]}>{session.status.replace('_', ' ')}</Badge>
        {running && (
          <span className={`text-xs font-medium ${connected ? 'text-brand-text' : 'text-warning-text'}`}>
            {connected ? '● Live' : '○ Reconnecting…'}
          </span>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="flex flex-col items-center justify-center py-10 lg:col-span-3">
          <ProgressRing percent={percent}>
            <p className="text-4xl font-bold tabular-nums">{energy.toFixed(1)}</p>
            <p className="text-sm text-muted">kWh added</p>
            {vehicle && (
              <p className="mt-1 text-xs text-muted">{Math.min(Math.round(percent), 100)}% of {vehicle.batteryCapacityKwh} kWh</p>
            )}
          </ProgressRing>

          <div className="mt-8 grid w-full max-w-md grid-cols-2 gap-4 text-center">
            <div className="rounded-xl bg-surface-2 p-4">
              <p className="text-xs text-muted">Cost so far</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{rupees(cost)}</p>
            </div>
            <div className="rounded-xl bg-surface-2 p-4">
              <p className="text-xs text-muted">Power</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {running ? (reading?.powerKw ?? '–') : '–'}
                <span className="ml-1 text-sm font-normal text-muted">kW</span>
              </p>
            </div>
          </div>

          {running && (
            <Button variant="danger" size="lg" loading={stopping} onClick={stop} className="mt-8 w-full max-w-md">
              Stop charging
            </Button>
          )}
        </Card>

        <Card className="lg:col-span-2 lg:self-start">
          <h2 className="mb-4 font-semibold">Progress</h2>
          <ol className="space-y-5">
            <Step state={running ? 'active' : 'done'} title="Charging" text={running ? 'Energy is being delivered' : 'Session ended'} />
            <Step
              state={!finished ? 'todo' : payment?.status === 'PENDING' || !payment ? 'active' : 'done'}
              title="Payment"
              text={!finished ? 'Starts when you stop' : !payment || payment.status === 'PENDING' ? 'Processing…' : 'Processed'}
            />
            <Step
              state={payment?.status === 'SUCCEEDED' ? 'done' : payment?.status === 'FAILED' ? 'failed' : 'todo'}
              title="Receipt"
              text={
                payment?.status === 'SUCCEEDED'
                  ? `Paid ${rupees(payment.amountPaise)}`
                  : payment?.status === 'FAILED'
                    ? 'Payment failed'
                    : 'Waiting for payment'
              }
            />
          </ol>
        </Card>
      </div>
    </div>
  );
}

function Step({
  state,
  title,
  text,
}: {
  state: 'todo' | 'active' | 'done' | 'failed';
  title: string;
  text: string;
}) {
  const icon =
    state === 'done' ? <CheckCircle2 size={22} className="text-brand-text" /> :
    state === 'active' ? <Loader2 size={22} className="animate-spin text-info-text" /> :
    state === 'failed' ? <XCircle size={22} className="text-danger-text" /> :
    <CircleDashed size={22} className="text-muted" />;
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5">{icon}</span>
      <div>
        <p className="font-medium">{title}</p>
        <p className="text-sm text-muted">{text}</p>
      </div>
    </li>
  );
}