import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiProperty, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';

export class HealthResponseDto {
  @ApiProperty({ example: 'ok', description: 'The API process is running and serving requests.' })
  status: 'ok';

  @ApiProperty({
    enum: ['up', 'down'],
    example: 'up',
    description: 'Result of a live `SELECT 1` against PostgreSQL (5 s connection timeout).',
  })
  database: 'up' | 'down';

  @ApiProperty({ example: '2026-12-19T12:00:00.000Z' })
  timestamp: string;
}

/**
 * Liveness endpoint. Always 200 while the process is serving requests; the
 * `database` field reports connectivity without failing the probe, so the API
 * can start and report status before PostgreSQL is configured.
 */
@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOkResponse({ type: HealthResponseDto })
  async check(): Promise<HealthResponseDto> {
    const databaseUp = await this.prisma.isDatabaseReachable();
    return {
      status: 'ok',
      database: databaseUp ? 'up' : 'down',
      timestamp: new Date().toISOString(),
    };
  }
}
