import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ChargerStatus } from '../../common/enums/charger-status.enum';
import { ReservationStatus } from '../../common/enums/reservation-status.enum';
import { SessionStatus } from '../../common/enums/session-status.enum';
import { ReservationsService } from '../reservations/reservations.service';
import { StationsService } from '../stations/stations.service';
import { ChargingGateway } from './charging.gateway';
import { ChargerDriver } from './simulator/charger-driver';
import type { TelemetryEvent } from './simulator/charger-driver';
import { ChargingSession } from './entities/charging-session.entity';
import { PaymentsService } from '../payments/payments.service';

const EARLY_START_MINUTES = 15; // a session may start up to 15 minutes before the slot

@Injectable()
export class ChargingService implements OnModuleInit {
  private readonly logger = new Logger(ChargingService.name);
  // live running totals so each reading needs no DB read
  private readonly live = new Map<string, { energy: number; pricePaise: number }>();

  constructor(
    @InjectRepository(ChargingSession) private readonly repo: Repository<ChargingSession>,
    private readonly driver: ChargerDriver,
    private readonly reservations: ReservationsService,
    private readonly stations: StationsService,
    private readonly gateway: ChargingGateway,
    private readonly payments: PaymentsService,
  ) {}

  async onModuleInit() {
    this.driver.onTelemetry((e) => void this.handleTelemetry(e));

    // The simulator lives in memory, so sessions left running by a crash or restart are dead.
    // Mark them INTERRUPTED and free their chargers. (Reservation clean-up comes with the workers.)
    const stuck = await this.repo.find({
      where: { status: In([SessionStatus.STARTING, SessionStatus.IN_PROGRESS]) },
    });
    for (const s of stuck) {
      await this.repo.update(s.id, { status: SessionStatus.INTERRUPTED, endedAt: new Date() });
      await this.stations.setChargerStatus(s.chargerId, ChargerStatus.AVAILABLE);
      this.logger.warn(`Session ${s.id} interrupted by restart`);
    }
  }

  async start(userId: string, reservationId: string) {
    const reservation = await this.reservations.findOneForUser(userId, reservationId);
    if (reservation.status !== ReservationStatus.CONFIRMED) {
      throw new ConflictException(`Reservation is ${reservation.status}, only CONFIRMED can start`);
    }
    const now = Date.now();
    if (now < reservation.startTime.getTime() - EARLY_START_MINUTES * 60000) {
      throw new ConflictException(`Too early, you can start ${EARLY_START_MINUTES} minutes before your slot`);
    }
    if (now >= reservation.endTime.getTime()) {
      throw new ConflictException('This reservation time has already passed');
    }

    const charger = await this.stations.findCharger(reservation.chargerId);
    if (charger.status !== ChargerStatus.AVAILABLE) {
      throw new ConflictException(`Charger is ${charger.status}`);
    }

    // The partial unique index (one live session per charger / per reservation) is the real guard.
    let session: ChargingSession;
    try {
      session = await this.repo.save(
        this.repo.create({
          userId,
          vehicleId: reservation.vehicleId,
          chargerId: charger.id,
          reservationId: reservation.id,
          status: SessionStatus.STARTING,
        }),
      );
    } catch (err: any) {
      if ((err?.driverError?.code ?? err?.code) === '23505') {
        throw new ConflictException('A session is already running on this charger');
      }
      throw err;
    }

    try {
      this.live.set(session.id, { energy: 0, pricePaise: charger.pricePerKwhPaise });
      await this.driver.start({
        sessionId: session.id,
        chargerId: charger.id,
        powerKw: charger.powerKw,
      });
      await this.stations.setChargerStatus(charger.id, ChargerStatus.CHARGING);
      await this.reservations.activate(userId, reservation.id);
      await this.repo.update(session.id, { status: SessionStatus.IN_PROGRESS });
      return this.findOneForUser(userId, session.id);
    } catch (err) {
      // compensate: undo whatever was done so the charger is never stuck
      this.live.delete(session.id);
      await this.driver.stop(session.id).catch(() => undefined);
      await this.stations.setChargerStatus(charger.id, ChargerStatus.AVAILABLE).catch(() => undefined);
      await this.repo.update(session.id, { status: SessionStatus.FAILED, endedAt: new Date() });
      throw err;
    }
  }

  async stop(userId: string, id: string) {
    const session = await this.findOneForUser(userId, id);
    if (session.status !== SessionStatus.IN_PROGRESS) {
      throw new ConflictException(`Session is ${session.status}, only IN_PROGRESS can stop`);
    }

    await this.driver.stop(id);
    const live = this.live.get(id);
    this.live.delete(id);
    const energy = live ? this.round3(live.energy) : session.energyKwh;
    const cost = live ? Math.round(energy * live.pricePaise) : session.costPaise;

    // status guard in the WHERE clause: if two stop calls race, only one wins
    const res = await this.repo.update(
      { id, status: SessionStatus.IN_PROGRESS },
      { status: SessionStatus.COMPLETED, endedAt: new Date(), energyKwh: energy, costPaise: cost },
    );
    if (!res.affected) throw new ConflictException('Session already stopped');

    await this.stations.setChargerStatus(session.chargerId, ChargerStatus.AVAILABLE);
    if (session.reservationId) await this.reservations.complete(session.reservationId);
    // A payment failure must never break ending the session, so it is caught and logged.
    try {
      await this.payments.createForSession({ userId: session.userId, sessionId: id, amountPaise: cost });
    } catch (err) {
      this.logger.error(`Could not create payment for session ${id}`, err as Error);
    }
    this.gateway.publish(id, 'ended', { sessionId: id, energyKwh: energy, costPaise: cost });
    return this.findOneForUser(userId, id);
  }

  findAllForUser(userId: string) {
    return this.repo.find({ where: { userId }, order: { startedAt: 'DESC' } });
  }

  async findOneForUser(userId: string, id: string) {
    const session = await this.repo.findOne({ where: { id, userId } });
    if (!session) throw new NotFoundException('Session not found');
    return session;
  }

    private async handleTelemetry(e: TelemetryEvent) {
    const live = this.live.get(e.sessionId);
    if (!live) return;
    live.energy += e.energyDeltaKwh;
    const energy = this.round3(live.energy);
    const cost = Math.round(energy * live.pricePaise);
    try {
      await this.repo.update(
        { id: e.sessionId, status: SessionStatus.IN_PROGRESS },
        { energyKwh: energy, costPaise: cost },
      );
      this.gateway.publish(e.sessionId, 'telemetry', {
        sessionId: e.sessionId,
        powerKw: e.powerKw,
        energyKwh: energy,
        costPaise: cost,
        at: e.at,
      });
    } catch (err) {
      this.logger.error(`Telemetry update failed for ${e.sessionId}`, err as Error);
    }
  }

  private round3(n: number) {
    return Math.round(n * 1000) / 1000;
  }
}