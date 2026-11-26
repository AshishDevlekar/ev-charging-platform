import { jest } from '@jest/globals';
import { PaymentStatus } from '../../common/enums/payment-status.enum';
import { PaymentsService } from './payments.service';

const fn = () => jest.fn<(...args: any[]) => any>();

describe('PaymentsService', () => {
  let repo: any, queue: any, queues: any, provider: any, service: PaymentsService;
  const input = { userId: 'u1', sessionId: 's1', amountPaise: 5999 };

  beforeEach(() => {
    repo = {
      create: fn().mockImplementation((x) => x),
      save: fn().mockImplementation(async (x) => ({ id: 'p1', ...x })),
      findOne: fn(),
      update: fn().mockResolvedValue({ affected: 1 }),
    };
    queue = { add: fn().mockResolvedValue(undefined) };
    queues = { getQueue: fn().mockReturnValue(queue) };
    provider = { charge: fn().mockResolvedValue({ reference: 'ref-1' }) };
    service = new PaymentsService(repo, queues, provider);
  });

  describe('createForSession', () => {
    it('uses a per-session idempotency key and queues one job keyed by payment id', async () => {
      const p = await service.createForSession(input);
      expect(p.idempotencyKey).toBe('session:s1');
      expect(queue.add).toHaveBeenCalledWith('charge', { paymentId: 'p1' }, expect.objectContaining({ jobId: 'p1', attempts: 3 }));
    });

    it('returns the existing payment on a duplicate key and queues nothing', async () => {
      repo.save.mockRejectedValue({ driverError: { code: '23505' } });
      repo.findOne.mockResolvedValue({ id: 'p-old' });
      await expect(service.createForSession(input)).resolves.toEqual({ id: 'p-old' });
      expect(queue.add).not.toHaveBeenCalled();
    });

    it('rethrows other database errors', async () => {
      repo.save.mockRejectedValue(new Error('boom'));
      await expect(service.createForSession(input)).rejects.toThrow('boom');
    });
  });

  describe('process (worker job)', () => {
    const run = (id: string) => (service as any).process(id);

    it('skips a payment that is no longer PENDING', async () => {
      repo.findOne.mockResolvedValue({ id: 'p1', status: PaymentStatus.SUCCEEDED });
      await run('p1');
      expect(provider.charge).not.toHaveBeenCalled();
    });

    it('charges the exact amount with the idempotency key, then marks SUCCEEDED', async () => {
      const payment = { id: 'p1', status: PaymentStatus.PENDING, amountPaise: 5999, idempotencyKey: 'session:s1' };
      repo.findOne.mockResolvedValue(payment);
      await run('p1');
      expect(provider.charge).toHaveBeenCalledWith({ amountPaise: 5999, idempotencyKey: 'session:s1' });
      expect(repo.update).toHaveBeenCalledWith(
        { id: 'p1', status: PaymentStatus.PENDING },
        { status: PaymentStatus.SUCCEEDED, providerRef: 'ref-1' },
      );
    });

    it('does not mark the payment when the provider throws, so BullMQ can retry', async () => {
      repo.findOne.mockResolvedValue({ id: 'p1', status: PaymentStatus.PENDING, amountPaise: 1, idempotencyKey: 'k' });
      provider.charge.mockRejectedValue(new Error('gateway timeout'));
      await expect(run('p1')).rejects.toThrow('gateway timeout');
      expect(repo.update).not.toHaveBeenCalled();
    });
  });
});