import { useFetch } from '../../lib/useFetch';
import type { DemandPoint, DemandResult } from '../../types';

const BAR: Record<DemandPoint['level'], string> = {
  LOW: 'bg-emerald-500',
  MEDIUM: 'bg-amber-400',
  HIGH: 'bg-red-500',
};

const hourLabel = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: 'numeric' });

export default function DemandCard({ stationId }: { stationId: string }) {
  const { data, loading } = useFetch<DemandResult>(`/stations/${stationId}/demand?hours=12`);

  if (loading && !data) return <p className="text-sm text-slate-400">Loading forecast…</p>;

  if (!data || !data.available) {
    return (
      <div className="rounded-xl bg-slate-800/40 p-4 text-sm text-slate-400">
        Demand forecast is unavailable right now.
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-slate-800/60 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-medium">Busy times, next 12 hours</h2>
        {data.bestWindow && (
          <p className="text-sm text-emerald-400">
            Best time to charge: {hourLabel(data.bestWindow.start)} to {hourLabel(data.bestWindow.end)}
          </p>
        )}
      </div>

      <div className="mt-4 flex gap-1">
        {data.forecast.map((p) => (
          <div key={p.at} className="flex flex-1 flex-col items-center gap-1">
            <div className="flex h-24 w-full items-end">
              <div
                title={`${hourLabel(p.at)}: ${p.level} (${Math.round(p.utilization * 100)}%)`}
                className={`w-full rounded-t ${BAR[p.level]}`}
                style={{ height: `${Math.max(p.utilization * 100, 4)}%` }}
              />
            </div>
            <span className="text-[10px] text-slate-500">{hourLabel(p.at)}</span>
          </div>
        ))}
      </div>

      <p className="mt-3 text-xs text-slate-500">
        Estimate from a model trained on {data.trainedOn}. Same forecast for every station.
      </p>
    </div>
  );
}