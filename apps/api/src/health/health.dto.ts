import { ApiProperty } from '@nestjs/swagger';

export class LivenessResponseDto {
  @ApiProperty({ example: 'ok', description: 'Process is up' })
  status: string;
}

export class HealthResponseDto {
  @ApiProperty({ example: 'ok', enum: ['ok', 'error'] })
  status: 'ok' | 'error';

  @ApiProperty({ example: 'up', enum: ['up', 'down'] })
  database: 'up' | 'down';

  @ApiProperty({ example: '2026-01-17T12:00:00.000Z' })
  timestamp: string;

  @ApiProperty({ example: 'api' })
  service: string;

  @ApiProperty({ example: '0.1.0' })
  version: string;
}
