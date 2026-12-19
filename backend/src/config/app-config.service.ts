import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type AppConfiguration, NodeEnv, validateEnvironment } from './env.validation';

const KEYS = ['NODE_ENV', 'PORT', 'DATABASE_URL', 'JWT_SECRET', 'CORS_ORIGINS', 'SWAGGER_ENABLED'] as const;

/**
 * Single, typed source of configuration for the application. Values were
 * already validated by ConfigModule at startup; they are normalized here.
 */
@Injectable()
export class AppConfigService {
  private readonly values: AppConfiguration;

  constructor(config: ConfigService) {
    const raw: Record<string, unknown> = {};
    for (const key of KEYS) raw[key] = config.get<string>(key);
    this.values = validateEnvironment(raw);
  }

  get nodeEnv(): NodeEnv {
    return this.values.nodeEnv;
  }
  get isProduction(): boolean {
    return this.values.nodeEnv === NodeEnv.Production;
  }
  get port(): number {
    return this.values.port;
  }
  /** Server-side only. Never log or return this value. */
  get databaseUrl(): string {
    return this.values.databaseUrl;
  }
  /** Server-side only. Never log or return this value. */
  get jwtSecret(): string {
    return this.values.jwtSecret;
  }
  get corsOrigins(): readonly string[] {
    return this.values.corsOrigins;
  }
  get swaggerEnabled(): boolean {
    return this.values.swaggerEnabled;
  }
}
