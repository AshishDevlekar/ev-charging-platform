import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StationsModule } from '../stations/stations.module';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { Reservation } from './entities/reservation.entity';
import { ReservationsController } from './reservations.controller';
import { ReservationsService } from './reservations.service';
import { ReservationMaintenance } from './reservation-maintenance.service';

@Module({
  imports: [TypeOrmModule.forFeature([Reservation]), VehiclesModule, StationsModule],
  controllers: [ReservationsController],
  providers: [ReservationsService, ReservationMaintenance],
  exports: [ReservationsService],
})
export class ReservationsModule {}