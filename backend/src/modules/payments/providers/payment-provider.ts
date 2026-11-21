export interface ChargeRequest {
  amountPaise: number;
  idempotencyKey: string;
}

export interface ChargeResult {
  reference: string;
}

// Same idea as ChargerDriver: the app only knows this class. Razorpay or Stripe would be one new subclass.
export abstract class PaymentProvider {
  /** Must be idempotent: the same key never charges twice. Throws if the charge fails. */
  abstract charge(req: ChargeRequest): Promise<ChargeResult>;
}