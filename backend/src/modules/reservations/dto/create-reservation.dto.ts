import { Type } from 'class-transformer';
import { IsDate, IsUUID } from 'class-validator';

export class CreateReservationDto {
  @IsUUID()
  vehicleId!: string;

  @IsUUID()
  chargerId!: string;

  @Type(() => Date)
  @IsDate()
  startTime!: Date;

  @Type(() => Date)
  @IsDate()
  endTime!: Date;
}