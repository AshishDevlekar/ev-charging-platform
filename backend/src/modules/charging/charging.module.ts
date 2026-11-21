import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReservationsModule } from '../reservations/reservations.module';
import { StationsModule } from '../stations/stations.module';
import { ChargingGateway } from './charging.gateway';
import { PaymentsModule } from '../payments/payments.module';
import { ChargingController } from './charging.controller';
import { ChargingService } from './charging.service';
import { ChargingSession } from './entities/charging-session.entity';
import { ChargerDriver } from './simulator/charger-driver';
import { SimulatorDriver } from './simulator/simulator.driver';

@Module({
    imports: [TypeOrmModule.forFeature([ChargingSession]), ReservationsModule, StationsModule, PaymentsModule],
  controllers: [ChargingController],
  providers: [
    ChargingService,
    ChargingGateway,
    // The one line to change when real OCPP/MQTT hardware arrives:
    { provide: ChargerDriver, useClass: SimulatorDriver },
  ],
  exports: [ChargingService],
})
export class ChargingModule {}