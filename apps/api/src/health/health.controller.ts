import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { HealthResponseDto, LivenessResponseDto } from './health.dto';
import { HealthService } from './health.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({
    summary: 'Health check',
    description: 'Liveness plus a database ping',
  })
  @ApiResponse({ status: 200, type: HealthResponseDto })
  @ApiResponse({
    status: 503,
    type: HealthResponseDto,
    description: 'Database unreachable',
  })
  async getHealth(): Promise<HealthResponseDto> {
    const result = await this.healthService.check();
    if (result.status !== 'ok') {
      // The body stays the report: a deploy reads the commit from it too.
      throw new ServiceUnavailableException(result);
    }
    return result;
  }

  @Get('live')
  @SkipThrottle()
  @ApiOperation({
    summary: 'Liveness probe',
    description: 'Process is running; checks nothing else',
  })
  @ApiResponse({ status: 200, type: LivenessResponseDto })
  getLiveness(): LivenessResponseDto {
    return { status: 'ok' };
  }
}
