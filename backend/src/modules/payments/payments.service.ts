import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaymentStatus } from '../../common/enums/payment-status.enum';
import { QueueService } from '../../infrastructure/queue/queue.service';
import { Payment } from './entities/payment.entity';
import { PaymentProvider } from './providers/payment-provider';

const QUEUE = 'payments';

@Injectable()
export class PaymentsService implements OnModuleInit {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly listeners: Array<(p: Payment) => void> = [];

  constructor(
    @InjectRepository(Payment) private readonly repo: Repository<Payment>,
    private readonly queues: QueueService,
    private readonly provider: PaymentProvider,
  ) {}

  onModuleInit() {
    const worker = this.queues.createWorker(QUEUE, (job) => this.process(job.data.paymentId));
    worker.on('failed', (job, err) => {
      if (!job) return;
      const max = job.opts.attempts ?? 1;
      this.logger.warn(`Payment ${job.data.paymentId} attempt ${job.attemptsMade}/${max} failed: ${err.message}`);
      if (job.attemptsMade >= max) void this.markFailed(job.data.paymentId);
    });
  }

  /** Other modules (the WebSocket gateway) subscribe here, so payments never imports them. */
  onUpdate(listener: (p: Payment) => void) {
    this.listeners.push(listener);
  }

  /** Called when a session ends. Safe to call twice: the idempotency key is unique. */
  async createForSession(input: { userId: string; sessionId: string; amountPaise: number }) {
    const idempotencyKey = `session:${input.sessionId}`;
    let payment: Payment;
    try {
      payment = await this.repo.save(this.repo.create({ ...input, idempotencyKey }));
    } catch (err: any) {
      if ((err?.driverError?.code ?? err?.code) !== '23505') throw err;
      const existing = await this.repo.findOne({ where: { idempotencyKey } });
      if (!existing) throw err;
      return existing; // already created by an earlier call
    }

    // jobId = payment id, so the same payment can never sit in the queue twice
    await this.queues.getQueue(QUEUE).add(
      'charge',
      { paymentId: payment.id },
      {
        jobId: payment.id,
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 }, // wait 2s, then 4s
        removeOnComplete: 1000,
        removeOnFail: 5000,
      },
    );
    return payment;
  }

  // The worker's job. Throwing makes BullMQ retry it.
  private async process(paymentId: string) {
    const payment = await this.repo.findOne({ where: { id: paymentId } });
    if (!payment || payment.status !== PaymentStatus.PENDING) return; // already handled

    const result = await this.provider.charge({
      amountPaise: payment.amountPaise,
      idempotencyKey: payment.idempotencyKey,
    });

    // status guard in WHERE: only one worker can move it out of PENDING
    const res = await this.repo.update(
      { id: paymentId, status: PaymentStatus.PENDING },
      { status: PaymentStatus.SUCCEEDED, providerRef: result.reference },
    );
    if (res.affected) await this.notify(paymentId);
  }

  private async markFailed(paymentId: string) {
    const res = await this.repo.update(
      { id: paymentId, status: PaymentStatus.PENDING },
      { status: PaymentStatus.FAILED },
    );
    if (res.affected) await this.notify(paymentId);
  }

  private async notify(paymentId: string) {
    const payment = await this.repo.findOne({ where: { id: paymentId } });
    if (!payment) return;
    for (const listener of this.listeners) listener(payment);
  }

  findAllForUser(userId: string) {
    return this.repo.find({ where: { userId }, order: { createdAt: 'DESC' } });
  }

  async findOneForUser(userId: string, id: string) {
    const payment = await this.repo.findOne({ where: { id, userId } });
    if (!payment) throw new NotFoundException('Payment not found');
    return payment;
  }
}