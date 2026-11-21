import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Charger } from './entities/charger.entity';
import { StationsController } from './stations.controller';
import { StationsService } from './stations.service';
import { AiClientModule } from '../ai-client/ai-client.module';

@Module({
  imports: [TypeOrmModule.forFeature([Charger]), AiClientModule],
  controllers: [StationsController],
  providers: [StationsService],
  exports: [StationsService],
})
export class StationsModule {}
