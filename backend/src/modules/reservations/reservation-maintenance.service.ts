import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { QueueService } from '../../infrastructure/queue/queue.service';
import { ReservationsService } from './reservations.service';

const QUEUE = 'reservation-maintenance';

@Injectable()
export class ReservationMaintenance implements OnModuleInit {
  private readonly logger = new Logger(ReservationMaintenance.name);

  constructor(
    private readonly queues: QueueService,
    private readonly reservations: ReservationsService,
  ) {}

  async onModuleInit() {
    // One repeating schedule stored in Redis. Restarting or running several instances
    // doesn't create duplicates, because the scheduler id is the same.
    await this.queues.getQueue(QUEUE).upsertJobScheduler('sweep-every-minute', { every: 60_000 }, { name: 'sweep', data: {} });

    this.queues.createWorker(
      QUEUE,
      async () => {
        const { noShow, expired } = await this.reservations.sweep();
        if (noShow || expired) {
          this.logger.log(`Swept reservations: ${noShow} no-show, ${expired} expired`);
        }
      },
      1,
    );
  }
}