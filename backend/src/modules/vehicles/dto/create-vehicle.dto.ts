import { Transform } from 'class-transformer';
import { IsEnum, IsNumber, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { ConnectorType } from '../../../common/enums/connector-type.enum';

export class CreateVehicleDto {
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  make!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(60)
  model!: string;

  // "mh 01 ab 1234" becomes "MH01AB1234" before validation
  @Transform(({ value }) =>
    typeof value === 'string' ? value.replace(/\s+/g, '').toUpperCase() : value,
  )
  @Matches(/^[A-Z0-9]{6,12}$/, { message: 'plateNumber must be 6 to 12 letters or digits' })
  plateNumber!: string;

  @IsEnum(ConnectorType)
  connectorType!: ConnectorType;

  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(1)
  @Max(300)
  batteryCapacityKwh!: number;
}