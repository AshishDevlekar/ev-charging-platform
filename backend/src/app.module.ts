import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import configuration from './config/configuration';
import { ChargingModule } from './modules/charging/charging.module';
import { RedisModule } from './infrastructure/redis/redis.module';
import { ReservationsModule } from './modules/reservations/reservations.module';
import { VehiclesModule } from './modules/vehicles/vehicles.module';
import { StationsModule } from './modules/stations/stations.module';
import { validationSchema } from './config/validation.schema';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './common/health/health.module';
import { UsersModule } from './modules/users/users.module';
import { AuthModule } from './modules/auth/auth.module';
import { QueueModule } from './infrastructure/queue/queue.module';
import { PaymentsModule } from './modules/payments/payments.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../.env'], // the root .env is the single source of truth
      load: [configuration],
      validationSchema,
    }),
    DatabaseModule,
    RedisModule,
    QueueModule,
    HealthModule,
    UsersModule,
    AuthModule,
    VehiclesModule,
    StationsModule,
    ReservationsModule,
    ChargingModule,
    PaymentsModule
    
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}