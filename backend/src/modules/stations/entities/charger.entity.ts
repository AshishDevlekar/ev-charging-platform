import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { ChargerStatus } from '../../../common/enums/charger-status.enum';
import { ConnectorType } from '../../../common/enums/connector-type.enum';

@Entity('chargers')
export class Charger {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'station_id', type: 'uuid' })
  stationId!: string;

  @Column({ type: 'varchar', length: 40 })
  label!: string;

  @Column({ name: 'connector_type', type: 'enum', enum: ConnectorType, enumName: 'connector_type' })
  connectorType!: ConnectorType;

  @Column({
    name: 'power_kw',
    type: 'numeric',
    precision: 6,
    scale: 2,
    transformer: { to: (v: number) => v, from: (v: string) => parseFloat(v) },
  })
  powerKw!: number;

  // integer paise per kWh, so 1800 means Rs 18.00
  @Column({ name: 'price_per_kwh_paise', type: 'integer' })
  pricePerKwhPaise!: number;

  @Column({
    type: 'enum',
    enum: ChargerStatus,
    enumName: 'charger_status',
    default: ChargerStatus.AVAILABLE,
  })
  status!: ChargerStatus;

  @Column({ name: 'last_heartbeat_at', type: 'timestamptz', nullable: true })
  lastHeartbeatAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}