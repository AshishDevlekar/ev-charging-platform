import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { ConnectorType } from '../../../common/enums/connector-type.enum';

@Entity('vehicles')
export class Vehicle {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ type: 'varchar', length: 60 })
  make!: string;

  @Column({ type: 'varchar', length: 60 })
  model!: string;

  @Column({ name: 'plate_number', type: 'varchar', length: 20 })
  plateNumber!: string;

  @Column({
    name: 'connector_type',
    type: 'enum',
    enum: ConnectorType,
    enumName: 'connector_type',
  })
  connectorType!: ConnectorType;

  // Postgres returns numeric as a string, so convert it to a number
  @Column({
    name: 'battery_capacity_kwh',
    type: 'numeric',
    precision: 5,
    scale: 1,
    transformer: {
      to: (value: number) => value,
      from: (value: string) => parseFloat(value),
    },
  })
  batteryCapacityKwh!: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}