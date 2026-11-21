export type Role = 'DRIVER' | 'ADMIN';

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