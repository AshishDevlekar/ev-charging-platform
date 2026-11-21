export interface StartParams {
  sessionId: string;
  chargerId: string;
  powerKw: number;
}

export interface TelemetryEvent {
  sessionId: string;
  chargerId: string;
  powerKw: number;
  energyDeltaKwh: number; // energy delivered since the previous reading
  at: Date;
}

export type TelemetryHandler = (event: TelemetryEvent) => void;

// Abstract class (not interface) so Nest can use it as an injection token.
export abstract class ChargerDriver {
  abstract start(params: StartParams): Promise<void>;
  abstract stop(sessionId: string): Promise<void>;
  abstract onTelemetry(handler: TelemetryHandler): void;
}