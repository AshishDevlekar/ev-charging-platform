import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsNumber, IsOptional, Max, Min } from 'class-validator';
import { ConnectorType } from '../../../common/enums/connector-type.enum';

export class NearbyQueryDto {
  @Type(() => Number) @IsNumber() @Min(-90) @Max(90)
  lat!: number;

  @Type(() => Number) @IsNumber() @Min(-180) @Max(180)
  lng!: number;

  @Type(() => Number) @IsOptional() @IsNumber() @Min(0.1) @Max(50)
  radiusKm: number = 5;

  @IsOptional() @IsEnum(ConnectorType)
  connectorType?: ConnectorType;

  @Type(() => Number) @IsOptional() @IsInt() @Min(1) @Max(50)
  limit: number = 20;
}