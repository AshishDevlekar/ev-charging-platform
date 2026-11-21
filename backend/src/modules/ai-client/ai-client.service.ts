import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface DemandPoint {
  at: string;
  utilization: number;
  level: 'LOW' | 'MEDIUM' | 'HIGH';
}

interface AiForecast {
  model: string;
  trained_on: string;
  forecast: DemandPoint[];
  best_window: { start: string; end: string; avg_utilization: number } | null;
}

export type DemandResult =
  | {
      available: true;
      model: string;
      trainedOn: string;
      forecast: DemandPoint[];
      bestWindow: { start: string; end: string; avgUtilization: number } | null;
    }
  | { available: false; reason: string };

const TIMEOUT_MS = 2000;

@Injectable()
export class AiClientService {
  private readonly logger = new Logger(AiClientService.name);
  private readonly baseUrl: string;

  constructor(config: ConfigService) {
    this.baseUrl = config.getOrThrow<string>('aiService.url');
  }

  // Never throws: the AI service is a nice-to-have, so its failure must not break the caller.
  async getDemand(hours: number): Promise<DemandResult> {
    try {
      const res = await fetch(`${this.baseUrl}/predict/demand?hours=${hours}`, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`AI service answered ${res.status}`);

      const data = (await res.json()) as AiForecast;
      return {
        available: true,
        model: data.model,
        trainedOn: data.trained_on,
        forecast: data.forecast,
        bestWindow: data.best_window && {
          start: data.best_window.start,
          end: data.best_window.end,
          avgUtilization: data.best_window.avg_utilization,
        },
      };
    } catch (err) {
      this.logger.warn(`Demand forecast unavailable: ${(err as Error).message}`);
      return { available: false, reason: 'Forecast service is unavailable' };
    }
  }
}