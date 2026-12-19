import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { AppConfigService } from '../config/app-config.service';
import { PrismaClient } from '../generated/prisma/client';

/** Fail health checks quickly instead of hanging when PostgreSQL is unreachable. */
const CONNECTION_TIMEOUT_MS = 5_000;

/**
 * Prisma 7 client using the `@prisma/adapter-pg` driver adapter.
 *
 * Connections are opened lazily by the pg pool, so the API can start (and
 * report `database: "down"` on /api/health) before PostgreSQL is available.
 * All queries go through Prisma's parameterized API or tagged-template
 * `$queryRaw`; `$queryRawUnsafe` must not be used with user input.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor(config: AppConfigService) {
    super({
      adapter: new PrismaPg({
        connectionString: config.databaseUrl,
        connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
      }),
    });
  }

  /** Runs `SELECT 1`. Logs the failure reason (never the connection string). */
  async isDatabaseReachable(): Promise<boolean> {
    try {
      await this.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      const reason = error instanceof Error ? `${error.name}: ${error.message.split('\n')[0]}` : String(error);
      this.logger.warn(`Database health check failed (${reason})`);
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
