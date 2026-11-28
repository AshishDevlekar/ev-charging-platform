import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue, Worker } from 'bullmq';
import type { ConnectionOptions, Job } from 'bullmq';
import { redisOptions } from '../redis/redis-options';

@Injectable()
export class QueueService implements OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private readonly connection: ConnectionOptions;
  private readonly queues = new Map<string, Queue>();
  private readonly workers: Worker[] = [];

    constructor(config: ConfigService) {
    this.connection = {
      ...redisOptions(config),
      maxRetriesPerRequest: null, // required by BullMQ workers
    } as ConnectionOptions;
  }

  getQueue(name: string): Queue {
    let queue = this.queues.get(name);
    if (!queue) {
      queue = new Queue(name, { connection: this.connection });
      this.queues.set(name, queue);
    }
    return queue;
  }

  createWorker(name: string, processor: (job: Job) => Promise<unknown>, concurrency = 5): Worker {
    const worker = new Worker(name, processor, { connection: this.connection, concurrency });
    worker.on('error', (err) => this.logger.error(`Worker ${name} error: ${err.message}`));
    this.workers.push(worker);
    return worker;
  }

  async onModuleDestroy() {
    await Promise.all(this.workers.map((w) => w.close()));
    await Promise.all([...this.queues.values()].map((q) => q.close()));
  }
}