export type Role = 'DRIVER' | 'ADMIN';

export const CONNECTOR_TYPES = [
  'CCS2',
  'CHADEMO',
  'TYPE2',
  'GBT',
  'BHARAT_AC001',
  'BHARAT_DC001',
] as const;
export type ConnectorType = (typeof CONNECTOR_TYPES)[number];

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface NearbyStation {
  id: string;
  name: string;
  operator: string | null;
  address: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  distanceMeters: number;
  totalChargers: number;
  availableChargers: number;
}

export type ChargerStatus = 'AVAILABLE' | 'RESERVED' | 'CHARGING' | 'FAULTED' | 'OFFLINE';

export interface Charger {
  id: string;
  stationId: string;
  label: string;
  connectorType: ConnectorType;
  powerKw: number;
  pricePerKwhPaise: number;
  status: ChargerStatus;
}

export interface StationDetail {
  id: string;
  name: string;
  operator: string | null;
  address: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  chargers: Charger[];
}

export interface Vehicle {
  id: string;
  make: string;
  model: string;
  plateNumber: string;
  connectorType: ConnectorType;
  batteryCapacityKwh: number;
}

export type ReservationStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'ACTIVE'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'NO_SHOW';

export interface Reservation {
  id: string;
  vehicleId: string;
  chargerId: string;
  startTime: string;
  endTime: string;
  status: ReservationStatus;
}

export interface ChargingSession {
  id: string;
  vehicleId: string;
  reservationId: string | null;
  status: 'STARTING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'INTERRUPTED';
  startedAt: string;
  endedAt: string | null;
  energyKwh: number;
  costPaise: number;
}

export interface Payment {
  id: string;
  sessionId: string;
  amountPaise: number;
  status: 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'REFUNDED';
}
export interface DemandPoint {
  at: string;
  utilization: number;
  level: 'LOW' | 'MEDIUM' | 'HIGH';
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