import { Controller, Get } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Controller('health')
export class HealthController {
  constructor(private readonly dataSource: DataSource) {}

  @Get()
  async check() {
    const [row] = await this.dataSource.query('SELECT PostGIS_Version() AS postgis');
    return { status: 'ok', database: 'up', postgis: row.postgis };
  }
}