import { IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateStationDto {
  @IsString() @MinLength(2) @MaxLength(150)
  name!: string;

  @IsOptional() @IsString() @MaxLength(100)
  operator?: string;

  @IsString() @MinLength(2) @MaxLength(255)
  address!: string;

  @IsString() @MinLength(2) @MaxLength(80)
  city!: string;

  @IsString() @MinLength(2) @MaxLength(80)
  state!: string;

  @IsNumber() @Min(-90) @Max(90)
  latitude!: number;

  @IsNumber() @Min(-180) @Max(180)
  longitude!: number;
}