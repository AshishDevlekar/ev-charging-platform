import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PaymentProvider } from './payment-provider';
import type { ChargeRequest, ChargeResult } from './payment-provider';

const FAILURE_RATE = 0.3; // 30% of attempts fail, so you can watch retries happen

@Injectable()
export class MockPaymentProvider extends PaymentProvider {
  // Real providers remember idempotency keys on their side. This map imitates that.
  private readonly completed = new Map<string, string>();

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const existing = this.completed.get(req.idempotencyKey);
    if (existing) return { reference: existing };

    await new Promise((resolve) => setTimeout(resolve, 300)); // pretend network call
    if (Math.random() < FAILURE_RATE) {
      throw new Error('Mock provider: card declined (simulated)');
    }
    const reference = `mock_${randomUUID()}`;
    this.completed.set(req.idempotencyKey, reference);
    return { reference };
  }
}