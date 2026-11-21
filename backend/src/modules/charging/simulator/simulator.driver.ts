import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ChargerDriver } from './charger-driver';
import type { StartParams, TelemetryHandler } from './charger-driver';

const TICK_MS = 2000; // a reading every 2 real seconds
const SPEEDUP = 60; // 1 real second = 1 simulated minute

@Injectable()
export class SimulatorDriver extends ChargerDriver implements OnModuleDestroy {
  private readonly timers = new Map<string, NodeJS.Timeout>();
  private handler?: TelemetryHandler;

  onTelemetry(handler: TelemetryHandler): void {
    this.handler = handler;
  }

  async start(p: StartParams): Promise<void> {
    if (this.timers.has(p.sessionId)) return;
    const simulatedHoursPerTick = ((TICK_MS / 1000) * SPEEDUP) / 3600;
    const timer = setInterval(() => {
      this.handler?.({
        sessionId: p.sessionId,
        chargerId: p.chargerId,
        powerKw: p.powerKw,
        energyDeltaKwh: p.powerKw * simulatedHoursPerTick,
        at: new Date(),
      });
    }, TICK_MS);
    this.timers.set(p.sessionId, timer);
  }

  async stop(sessionId: string): Promise<void> {
    const timer = this.timers.get(sessionId);
    if (timer) clearInterval(timer);
    this.timers.delete(sessionId);
  }

  onModuleDestroy() {
    for (const timer of this.timers.values()) clearInterval(timer);
    this.timers.clear();
  }
}