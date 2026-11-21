import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { Vehicle } from './entities/vehicle.entity';

@Injectable()
export class VehiclesService {
  constructor(@InjectRepository(Vehicle) private readonly repo: Repository<Vehicle>) {}

  async create(userId: string, dto: CreateVehicleDto) {
    try {
      return await this.repo.save(this.repo.create({ ...dto, userId }));
    } catch (err) {
      this.rethrow(err);
    }
  }

  findAllForUser(userId: string) {
    return this.repo.find({ where: { userId }, order: { createdAt: 'DESC' } });
  }

  // Every lookup includes userId, so one user can never read or change another's vehicle.
  // A vehicle owned by someone else looks exactly like one that doesn't exist (404).
  async findOneForUser(userId: string, id: string) {
    const vehicle = await this.repo.findOne({ where: { id, userId } });
    if (!vehicle) throw new NotFoundException('Vehicle not found');
    return vehicle;
  }

  async update(userId: string, id: string, dto: UpdateVehicleDto) {
    const vehicle = await this.findOneForUser(userId, id);
    Object.assign(vehicle, dto);
    try {
      return await this.repo.save(vehicle);
    } catch (err) {
      this.rethrow(err);
    }
  }

  async remove(userId: string, id: string) {
    const vehicle = await this.findOneForUser(userId, id);
    try {
      await this.repo.remove(vehicle);
    } catch (err) {
      this.rethrow(err);
    }
  }

  private rethrow(err: any): never {
    const code = err?.driverError?.code ?? err?.code;
    if (code === '23505') throw new ConflictException('Plate number already registered');
    if (code === '23503') {
      throw new ConflictException('Vehicle has reservations or charging sessions and cannot be deleted');
    }
    throw err;
  }
}