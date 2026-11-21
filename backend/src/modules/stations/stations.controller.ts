import {
  Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CreateChargerDto } from './dto/create-charger.dto';
import { CreateStationDto } from './dto/create-station.dto';
import { NearbyQueryDto } from './dto/nearby-query.dto';
import { UpdateStationDto } from './dto/update-station.dto';
import { StationsService } from './stations.service';
import { AiClientService } from '../ai-client/ai-client.service';

@ApiTags('stations')
@Controller('stations')
export class StationsController {
    constructor(
    private readonly stations: StationsService,
    private readonly ai: AiClientService,
  ) {}

  // Public: anyone can browse the map. Declared before ':id' so "nearby" isn't read as an id.
  @Get('nearby')
  nearby(@Query() query: NearbyQueryDto) {
    return this.stations.nearby(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.stations.findOne(id);
  }

    // Public. Checks the station exists (404 otherwise), then asks the AI service.
  @Get(':id/demand')
  async demand(@Param('id', ParseUUIDPipe) id: string, @Query('hours') hours?: string) {
    await this.stations.findOne(id);
    const h = Math.min(Math.max(parseInt(hours ?? '12', 10) || 12, 1), 48);
    return this.ai.getDemand(h);
  }

  // ---------- admin only ----------
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Post()
  create(@Body() dto: CreateStationDto) {
    return this.stations.create(dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateStationDto) {
    return this.stations.update(id, dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Post(':id/chargers')
  addCharger(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CreateChargerDto) {
    return this.stations.addCharger(id, dto);
  }
}