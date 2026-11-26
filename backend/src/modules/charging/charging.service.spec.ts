import { jest } from '@jest/globals';
import { ConflictException } from '@nestjs/common';
import { SessionStatus } from '../../common/enums/session-status.enum';
import { ChargingService } from './charging.service';

const fn = () => jest.fn<(...args: any[]) => any>();

describe('ChargingService money and energy maths', () => {
  let repo: any, driver: any, reservations: any, stations: any, gateway: any, payments: any;
  let service: ChargingService;

  const session = (over: any = {}) => ({
    id: 's1', userId: 'u1', chargerId: 'c1', reservationId: 'r1',
    status: SessionStatus.IN_PROGRESS, energyKwh: 0, costPaise: 0, ...over,
  });
  const setLive = (energy: number, pricePaise: number) =>
    (service as any).live.set('s1', { energy, pricePaise });
  const telemetry = (energyDeltaKwh: number) =>
    (service as any).handleTelemetry({ sessionId: 's1', energyDeltaKwh, powerKw: 22, at: new Date() });

  beforeEach(() => {
    repo = {
      findOne: fn().mockResolvedValue(session()),
      update: fn().mockResolvedValue({ affected: 1 }),
    };
    driver = { onTelemetry: fn(), stop: fn().mockResolvedValue(undefined) };
    reservations = { complete: fn().mockResolvedValue(undefined) };
    stations = { setChargerStatus: fn().mockResolvedValue(undefined) };
    gateway = { publish: fn() };
    payments = { createForSession: fn().mockResolvedValue({}) };
    service = new ChargingService(repo, driver, reservations, stations, gateway, payments);
  });

  describe('telemetry', () => {
    it('adds up readings and prices them in whole paise', async () => {
      setLive(0, 1800);
      for (let i = 0; i < 7; i++) await telemetry(0.1); // floating point gives 0.7000000000000001
      const last = repo.update.mock.calls.at(-1)[1];
      expect(last.energyKwh).toBe(0.7);
      expect(last.costPaise).toBe(1260);
    });

    it('always produces an integer cost', async () => {
      setLive(0, 1850);
      await telemetry(0.333);
      const { costPaise } = repo.update.mock.calls[0][1];
      expect(Number.isInteger(costPaise)).toBe(true);
      expect(costPaise).toBe(616); // 0.333 * 1850 = 616.05
    });

    it('rounds energy to 3 decimals before pricing', async () => {
      setLive(0, 1800);
      await telemetry(0.0004); // rounds to 0.000 kWh
      expect(repo.update.mock.calls[0][1]).toMatchObject({ energyKwh: 0, costPaise: 0 });
    });

    it('ignores readings for sessions that are not live', async () => {
      await telemetry(1);
      expect(repo.update).not.toHaveBeenCalled();
    });

    it('only updates a session that is still IN_PROGRESS', async () => {
      setLive(0, 1800);
      await telemetry(1);
      expect(repo.update.mock.calls[0][0]).toMatchObject({ id: 's1', status: SessionStatus.IN_PROGRESS });
    });
  });

  describe('stop', () => {
    it('bills the final rounded energy and sends the amount to payments', async () => {
      setLive(3.3333, 1800);
      await service.stop('u1', 's1');
      expect(repo.update.mock.calls[0][1]).toMatchObject({
        status: SessionStatus.COMPLETED, energyKwh: 3.333, costPaise: 5999,
      });
      expect(payments.createForSession).toHaveBeenCalledWith({ userId: 'u1', sessionId: 's1', amountPaise: 5999 });
      expect(stations.setChargerStatus).toHaveBeenCalled();
      expect(reservations.complete).toHaveBeenCalledWith('r1');
    });

    it('rejects stopping a session that is not IN_PROGRESS', async () => {
      repo.findOne.mockResolvedValue(session({ status: SessionStatus.COMPLETED }));
      await expect(service.stop('u1', 's1')).rejects.toBeInstanceOf(ConflictException);
      expect(payments.createForSession).not.toHaveBeenCalled();
    });

    it('loses a stop race cleanly: 409 and no payment', async () => {
      setLive(1, 1800);
      repo.update.mockResolvedValue({ affected: 0 });
      await expect(service.stop('u1', 's1')).rejects.toBeInstanceOf(ConflictException);
      expect(payments.createForSession).not.toHaveBeenCalled();
    });

    it('still ends the session when the payment cannot be created', async () => {
      setLive(1, 1800);
      payments.createForSession.mockRejectedValue(new Error('db down'));
      await expect(service.stop('u1', 's1')).resolves.toBeDefined();
      expect(gateway.publish).toHaveBeenCalledWith('s1', 'ended', expect.objectContaining({ costPaise: 1800 }));
    });
  });
});