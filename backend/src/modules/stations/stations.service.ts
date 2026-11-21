import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { CreateChargerDto } from './dto/create-charger.dto';
import { CreateStationDto } from './dto/create-station.dto';
import { NearbyQueryDto } from './dto/nearby-query.dto';
import { UpdateStationDto } from './dto/update-station.dto';
import { Charger } from './entities/charger.entity';
import { ChargerStatus } from '../../common/enums/charger-status.enum';

const STATION_SELECT = `
  SELECT id, name, operator, address, city, state,
         is_active AS "isActive",
         ST_Y(location::geometry) AS latitude,
         ST_X(location::geometry) AS longitude,
         created_at AS "createdAt"
  FROM stations`;

const POINT = `ST_SetSRID(ST_MakePoint($1::float8, $2::float8), 4326)::geography`;

@Injectable()
export class StationsService {
  constructor(
    private readonly ds: DataSource,
    @InjectRepository(Charger) private readonly chargers: Repository<Charger>,
  ) {}

  async create(dto: CreateStationDto) {
    const [row] = await this.ds.query(
      `INSERT INTO stations (name, operator, address, city, state, location)
       VALUES ($3, $4, $5, $6, $7, ${POINT})
       RETURNING id`,
      [dto.longitude, dto.latitude, dto.name, dto.operator ?? null, dto.address, dto.city, dto.state],
    );
    return this.findOne(row.id);
  }

  async update(id: string, dto: UpdateStationDto) {
    const current = await this.findOne(id);
    await this.ds.query(
      `UPDATE stations
       SET name = $3, operator = $4, address = $5, city = $6, state = $7,
           location = ${POINT}
       WHERE id = $8`,
      [
        dto.longitude ?? current.longitude,
        dto.latitude ?? current.latitude,
        dto.name ?? current.name,
        dto.operator ?? current.operator,
        dto.address ?? current.address,
        dto.city ?? current.city,
        dto.state ?? current.state,
        id,
      ],
    );
    return this.findOne(id);
  }

  async findOne(id: string) {
    const [station] = await this.ds.query(`${STATION_SELECT} WHERE id = $1`, [id]);
    if (!station) throw new NotFoundException('Station not found');
    const chargers = await this.chargers.find({ where: { stationId: id }, order: { label: 'ASC' } });
    return { ...station, chargers };
  }

  // GiST index + ST_DWithin finds candidates fast; ST_Distance orders them.
  async nearby(q: NearbyQueryDto) {
    const params: unknown[] = [q.lng, q.lat, q.radiusKm * 1000, q.limit];
    let join = 'c.station_id = s.id';
    let having = '';
    if (q.connectorType) {
      params.push(q.connectorType);
      join += ' AND c.connector_type = $5::connector_type';
      having = 'HAVING COUNT(c.id) > 0'; // only stations that have this connector
    }

    const rows = await this.ds.query(
      `SELECT s.id, s.name, s.operator, s.address, s.city, s.state,
              ST_Y(s.location::geometry) AS latitude,
              ST_X(s.location::geometry) AS longitude,
              ST_Distance(s.location, ${POINT}) AS distance_m,
              COUNT(c.id)::int AS total_chargers,
              (COUNT(c.id) FILTER (WHERE c.status = 'AVAILABLE'))::int AS available_chargers
       FROM stations s
       LEFT JOIN chargers c ON ${join}
       WHERE s.is_active AND ST_DWithin(s.location, ${POINT}, $3::float8)
       GROUP BY s.id
       ${having}
       ORDER BY distance_m
       LIMIT $4::int`,
      params,
    );

    return rows.map((r: any) => ({
      id: r.id,
      name: r.name,
      operator: r.operator,
      address: r.address,
      city: r.city,
      state: r.state,
      latitude: r.latitude,
      longitude: r.longitude,
      distanceMeters: Math.round(r.distance_m),
      totalChargers: r.total_chargers,
      availableChargers: r.available_chargers,
    }));
  }
    async findCharger(id: string) {
    const charger = await this.chargers.findOne({ where: { id } });
    if (!charger) throw new NotFoundException('Charger not found');
    return charger;
  }
    async setChargerStatus(id: string, status: ChargerStatus) {
    const res = await this.chargers.update({ id }, { status });
    if (!res.affected) throw new NotFoundException('Charger not found');
  }

  async addCharger(stationId: string, dto: CreateChargerDto) {
    await this.findOne(stationId); // 404 if the station doesn't exist
    try {
      return await this.chargers.save(this.chargers.create({ ...dto, stationId }));
    } catch (err: any) {
      if ((err?.driverError?.code ?? err?.code) === '23505') {
        throw new ConflictException('A charger with this label already exists at this station');
      }
      throw err;
    }
  }
}