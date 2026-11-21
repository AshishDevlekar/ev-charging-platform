import { IsEnum, IsInt, IsNumber, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { ConnectorType } from '../../../common/enums/connector-type.enum';

export class CreateChargerDto {
  @IsString() @MinLength(1) @MaxLength(40)
  label!: string;

  @IsEnum(ConnectorType)
  connectorType!: ConnectorType;

  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.1) @Max(1000)
  powerKw!: number;

  @IsInt() @Min(0) @Max(100000)
  pricePerKwhPaise!: number;
}