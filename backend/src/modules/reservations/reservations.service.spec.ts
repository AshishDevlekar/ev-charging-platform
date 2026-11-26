import { jest } from '@jest/globals';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { ChargerStatus } from '../../common/enums/charger-status.enum';
import { ReservationStatus } from '../../common/enums/reservation-status.enum';
import { ReservationsService } from './reservations.service';

const fn = () => jest.fn<(...args: any[]) => any>();
const minutes = (m: number) => new Date(Date.now() + m * 60000);

describe('ReservationsService.create', () => {
  let repo: any, redis: any, vehicles: any, stations: any, service: ReservationsService;

  const vehicle = { id: 'veh-1', connectorType: 'CCS2' };
  const charger = { id: 'chg-1', connectorType: 'CCS2', status: ChargerStatus.AVAILABLE };
  const dto = (over: any = {}) => ({
    vehicleId: 'veh-1',
    chargerId: 'chg-1',
    startTime: minutes(60),
    endTime: minutes(120),
    ...over,
  });

  beforeEach(() => {
    repo = { create: fn().mockImplementation((x) => x), save: fn().mockImplementation(async (x) => ({ id: 'r-1', ...x })) };
    redis = { acquireLock: fn().mockResolvedValue('token'), releaseLock: fn().mockResolvedValue(undefined) };
    vehicles = { findOneForUser: fn().mockResolvedValue(vehicle) };
    stations = { findCharger: fn().mockResolvedValue(charger) };
    service = new ReservationsService(repo, redis, vehicles, stations);
  });

  it('creates a CONFIRMED reservation and releases the lock', async () => {
    const res = await service.create('user-1', dto() as any);
    expect(res.status).toBe(ReservationStatus.CONFIRMED);
    expect(redis.releaseLock).toHaveBeenCalledWith('lock:charger:chg-1', 'token');
  });

  it('rejects a start time in the past', async () => {
    await expect(service.create('u', dto({ startTime: minutes(-5), endTime: minutes(60) }) as any))
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a duration under 15 minutes', async () => {
    await expect(service.create('u', dto({ startTime: minutes(60), endTime: minutes(70) }) as any))
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a duration over 240 minutes', async () => {
    await expect(service.create('u', dto({ startTime: minutes(60), endTime: minutes(60 + 241) }) as any))
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects bookings more than 30 days ahead', async () => {
    const start = minutes(31 * 24 * 60);
    await expect(service.create('u', dto({ startTime: start, endTime: new Date(start.getTime() + 3600000) }) as any))
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a connector mismatch', async () => {
    stations.findCharger.mockResolvedValue({ ...charger, connectorType: 'CHAdeMO' });
    await expect(service.create('u', dto() as any)).rejects.toBeInstanceOf(BadRequestException);
  });

  it.each([ChargerStatus.FAULTED, ChargerStatus.OFFLINE])('rejects a %s charger', async (status) => {
    stations.findCharger.mockResolvedValue({ ...charger, status });
    await expect(service.create('u', dto() as any)).rejects.toBeInstanceOf(ConflictException);
  });

  it('returns 409 when the Redis lock is not acquired, and never saves', async () => {
    redis.acquireLock.mockResolvedValue(null);
    await expect(service.create('u', dto() as any)).rejects.toBeInstanceOf(ConflictException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('maps the exclusion constraint error (23P01) to 409 and still releases the lock', async () => {
    repo.save.mockRejectedValue({ driverError: { code: '23P01' } });
    await expect(service.create('u', dto() as any)).rejects.toBeInstanceOf(ConflictException);
    expect(redis.releaseLock).toHaveBeenCalled();
  });

  it('rethrows unknown database errors', async () => {
    repo.save.mockRejectedValue(new Error('boom'));
    await expect(service.create('u', dto() as any)).rejects.toThrow('boom');
  });
});