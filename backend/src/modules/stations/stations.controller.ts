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

@ApiTags('stations')
@Controller('stations')
export class StationsController {
  constructor(private readonly stations: StationsService) {}

  // Public: anyone can browse the map. Declared before ':id' so "nearby" isn't read as an id.
  @Get('nearby')
  nearby(@Query() query: NearbyQueryDto) {
    return this.stations.nearby(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.stations.findOne(id);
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