import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChargerStatus } from '../../common/enums/charger-status.enum';
import { ReservationStatus } from '../../common/enums/reservation-status.enum';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { StationsService } from '../stations/stations.service';
import { VehiclesService } from '../vehicles/vehicles.service';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { Reservation } from './entities/reservation.entity';
import { assertTransition } from './reservation-state-machine';

const MIN_MINUTES = 15;
const MAX_MINUTES = 240;
const MAX_ADVANCE_DAYS = 30;
const LOCK_TTL_MS = 5000;

@Injectable()
export class ReservationsService {
  constructor(
    @InjectRepository(Reservation) private readonly repo: Repository<Reservation>,
    private readonly redis: RedisService,
    private readonly vehicles: VehiclesService,
    private readonly stations: StationsService,
  ) {}

    async activate(userId: string, id: string) {
    const reservation = await this.findOneForUser(userId, id);
    assertTransition(reservation.status, ReservationStatus.ACTIVE);
    reservation.status = ReservationStatus.ACTIVE;
    return this.repo.save(reservation);
  }

  async complete(id: string) {
    const reservation = await this.repo.findOne({ where: { id } });
    if (!reservation) throw new NotFoundException('Reservation not found');
    assertTransition(reservation.status, ReservationStatus.COMPLETED);
    reservation.status = ReservationStatus.COMPLETED;
    return this.repo.save(reservation);
  }

    // Runs from the background job. Never touches ACTIVE reservations.
  async sweep() {
    const noShow = await this.repo
      .createQueryBuilder()
      .update(Reservation)
      .set({ status: ReservationStatus.NO_SHOW })
      .where('status = :s AND end_time < now()', { s: ReservationStatus.CONFIRMED })
      .execute();

    const expired = await this.repo
      .createQueryBuilder()
      .update(Reservation)
      .set({ status: ReservationStatus.EXPIRED })
      .where(`status = :s AND created_at < now() - interval '10 minutes'`, { s: ReservationStatus.PENDING })
      .execute();

    return { noShow: noShow.affected ?? 0, expired: expired.affected ?? 0 };
  }

  async create(userId: string, dto: CreateReservationDto) {
    this.validateWindow(dto.startTime, dto.endTime);

    // 404 unless the vehicle belongs to this user
    const vehicle = await this.vehicles.findOneForUser(userId, dto.vehicleId);
    const charger = await this.stations.findCharger(dto.chargerId);

    if (charger.status === ChargerStatus.FAULTED || charger.status === ChargerStatus.OFFLINE) {
      throw new ConflictException(`Charger is ${charger.status} and cannot be booked`);
    }
    if (charger.connectorType !== vehicle.connectorType) {
      throw new BadRequestException(
        `Connector mismatch: vehicle uses ${vehicle.connectorType}, charger has ${charger.connectorType}`,
      );
    }

    // Layer 1: Redis lock. Cheap, fast, rejects most concurrent attempts early.
    const lockKey = `lock:charger:${charger.id}`;
    const token = await this.redis.acquireLock(lockKey, LOCK_TTL_MS);
    if (!token) {
      throw new ConflictException('This charger is being booked right now, please retry');
    }

    try {
      return await this.repo.save(
        this.repo.create({
          userId,
          vehicleId: vehicle.id,
          chargerId: charger.id,
          startTime: dto.startTime,
          endTime: dto.endTime,
          status: ReservationStatus.CONFIRMED,
        }),
      );
    } catch (err: any) {
      // Layer 2: the database exclusion constraint. Correct even if the lock failed or expired.
      if ((err?.driverError?.code ?? err?.code) === '23P01') {
        throw new ConflictException('That time slot is already booked for this charger');
      }
      throw err;
    } finally {
      await this.redis.releaseLock(lockKey, token);
    }
  }

  findAllForUser(userId: string) {
    return this.repo.find({ where: { userId }, order: { startTime: 'DESC' } });
  }

  async findOneForUser(userId: string, id: string) {
    const reservation = await this.repo.findOne({ where: { id, userId } });
    if (!reservation) throw new NotFoundException('Reservation not found');
    return reservation;
  }

  async cancel(userId: string, id: string) {
    const reservation = await this.findOneForUser(userId, id);
    assertTransition(reservation.status, ReservationStatus.CANCELLED);
    reservation.status = ReservationStatus.CANCELLED;
    return this.repo.save(reservation);
  }

  private validateWindow(start: Date, end: Date) {
    const now = Date.now();
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      throw new BadRequestException('Invalid start or end time');
    }
    if (start.getTime() <= now) throw new BadRequestException('startTime must be in the future');
    if (end.getTime() <= start.getTime()) throw new BadRequestException('endTime must be after startTime');

    const minutes = (end.getTime() - start.getTime()) / 60000;
    if (minutes < MIN_MINUTES || minutes > MAX_MINUTES) {
      throw new BadRequestException(`Duration must be between ${MIN_MINUTES} and ${MAX_MINUTES} minutes`);
    }
    if (start.getTime() > now + MAX_ADVANCE_DAYS * 86400000) {
      throw new BadRequestException(`Cannot book more than ${MAX_ADVANCE_DAYS} days ahead`);
    }
  }
}