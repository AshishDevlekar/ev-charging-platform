import { TrendingUp } from 'lucide-react';
import Card from '../../components/ui/Card';
import Skeleton from '../../components/ui/Skeleton';
import { cn } from '../../lib/cn';
import { useFetch } from '../../lib/useFetch';
import type { DemandPoint, DemandResult } from '../../types';

const BAR: Record<DemandPoint['level'], string> = {
  LOW: 'bg-emerald-500',
  MEDIUM: 'bg-amber-400',
  HIGH: 'bg-red-500',
};

const hourLabel = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric' });

export default function DemandCard({ stationId }: { stationId: string }) {
  const { data, loading } = useFetch<DemandResult>(`/stations/${stationId}/demand?hours=12`);

  if (loading && !data) return <Skeleton className="h-52" />;

  if (!data || !data.available) {
    return (
      <Card className="text-sm text-muted">Demand forecast is unavailable right now.</Card>
    );
  }

  const win = data.bestWindow
    ? { start: new Date(data.bestWindow.start).getTime(), end: new Date(data.bestWindow.end).getTime() }
    : null;

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
            <TrendingUp size={16} />
          </span>
          <h2 className="font-semibold">Busy times, next 12 hours</h2>
        </div>
        {data.bestWindow && (
          <span className="rounded-full bg-brand-soft px-3 py-1 text-sm font-medium text-brand-text">
            Best time: {hourLabel(data.bestWindow.start)} to {hourLabel(data.bestWindow.end)}
          </span>
        )}
      </div>

      <div className="mt-5 flex gap-1.5">
        {data.forecast.map((p) => {
          const t = new Date(p.at).getTime();
          const best = win !== null && t >= win.start && t < win.end;
          return (
            <div key={p.at} className="flex flex-1 flex-col items-center gap-1.5">
              <div className="flex h-28 w-full items-end">
                <div
                  title={`${hourLabel(p.at)}: ${p.level} (${Math.round(p.utilization * 100)}%)`}
                  className={cn('w-full rounded-t-md', BAR[p.level], best && 'ring-2 ring-brand ring-offset-2 ring-offset-surface')}
                  style={{ height: `${Math.max(p.utilization * 100, 4)}%` }}
                />
              </div>
              <span className={cn('text-[10px]', best ? 'font-bold text-brand-text' : 'text-muted')}>
                {hourLabel(p.at)}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />Quiet</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-amber-400" />Moderate</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-red-500" />Busy</span>
      </div>
      <p className="mt-2 text-xs text-muted">
        Estimate from a model trained on {data.trainedOn}. Same forecast for every station.
      </p>
    </Card>
  );
}