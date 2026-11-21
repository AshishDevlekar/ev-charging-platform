import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ChargingService } from './charging.service';
import { StartSessionDto } from './dto/start-session.dto';

@ApiTags('sessions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('sessions')
export class ChargingController {
  constructor(private readonly charging: ChargingService) {}

  @Post()
  start(@CurrentUser() user: AuthUser, @Body() dto: StartSessionDto) {
    return this.charging.start(user.sub, dto.reservationId);
  }

  @Post(':id/stop')
  stop(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.charging.stop(user.sub, id);
  }

  @Get()
  findAll(@CurrentUser() user: AuthUser) {
    return this.charging.findAllForUser(user.sub);
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.charging.findOneForUser(user.sub, id);
  }
}