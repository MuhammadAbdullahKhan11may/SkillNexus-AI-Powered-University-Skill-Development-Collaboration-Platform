import { plainToInstance, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
  validateSync,
  type ValidationError,
} from 'class-validator';

export enum NodeEnv {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

export const DEFAULT_PORT = 8000;
export const DEFAULT_DEV_CORS_ORIGIN = 'http://localhost:5173';

function toBoolean({ value }: { value: unknown }): unknown {
  if (typeof value !== 'string') return value;
  const normalized = value.trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  return value;
}

/**
 * Raw environment variables accepted by the API. Validated once at startup.
 * Error messages name the variable but never echo its value, so secrets are
 * not written to logs.
 */
export class EnvironmentVariables {
  @IsEnum(NodeEnv, { message: 'NODE_ENV must be one of: development, production, test' })
  NODE_ENV: NodeEnv = NodeEnv.Development;

  @Transform(({ value }) => (value === undefined || value === '' ? DEFAULT_PORT : Number(value)))
  @IsInt({ message: 'PORT must be an integer' })
  @Min(1, { message: 'PORT must be between 1 and 65535' })
  @Max(65535, { message: 'PORT must be between 1 and 65535' })
  PORT: number = DEFAULT_PORT;

  @IsString({ message: 'DATABASE_URL is required' })
  @Matches(/^postgres(ql)?:\/\/\S+$/, {
    message: 'DATABASE_URL must be a postgresql:// connection string',
  })
  DATABASE_URL: string;

  @IsString({ message: 'JWT_SECRET is required' })
  @MinLength(32, { message: 'JWT_SECRET must be at least 32 characters long' })
  JWT_SECRET: string;

  @IsOptional()
  @IsString({ message: 'CORS_ORIGINS must be a comma-separated list of origins' })
  CORS_ORIGINS?: string;

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean({ message: 'SWAGGER_ENABLED must be true or false' })
  SWAGGER_ENABLED?: boolean;
}

/** Validated, normalized configuration consumed through AppConfigService. */
export interface AppConfiguration {
  nodeEnv: NodeEnv;
  port: number;
  databaseUrl: string;
  jwtSecret: string;
  corsOrigins: string[];
  swaggerEnabled: boolean;
}

export class EnvironmentValidationError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid environment configuration:\n - ${problems.join('\n - ')}`);
    this.name = 'EnvironmentValidationError';
  }
}

function collectMessages(errors: ValidationError[]): string[] {
  return errors.flatMap((error) => [
    ...Object.values(error.constraints ?? {}),
    ...collectMessages(error.children ?? []),
  ]);
}

/** Parses CORS_ORIGINS into exact origins (scheme://host[:port]). */
function parseCorsOrigins(raw: string | undefined, nodeEnv: NodeEnv, problems: string[]): string[] {
  if (raw === undefined || raw.trim() === '') {
    if (nodeEnv === NodeEnv.Production) {
      problems.push('CORS_ORIGINS is required when NODE_ENV=production');
      return [];
    }
    return [DEFAULT_DEV_CORS_ORIGIN];
  }

  const origins: string[] = [];
  for (const entry of raw.split(',').map((value) => value.trim()).filter(Boolean)) {
    if (entry.includes('*')) {
      problems.push('CORS_ORIGINS must not contain wildcards');
      continue;
    }
    let url: URL;
    try {
      url = new URL(entry);
    } catch {
      problems.push(`CORS_ORIGINS contains an invalid origin: ${entry}`);
      continue;
    }
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== entry.replace(/\/$/, '')) {
      problems.push(`CORS_ORIGINS entries must be bare http(s) origins without paths: ${entry}`);
      continue;
    }
    origins.push(url.origin);
  }
  if (origins.length === 0 && problems.length === 0) {
    problems.push('CORS_ORIGINS must list at least one origin');
  }
  return [...new Set(origins)];
}

/**
 * Validates `process.env`-style input. Used by ConfigModule at startup; throws
 * EnvironmentValidationError so the process fails fast with a clear message.
 */
export function validateEnvironment(raw: Record<string, unknown>): AppConfiguration {
  const env = plainToInstance(EnvironmentVariables, raw, { exposeDefaultValues: true });
  const errors = validateSync(env, { skipMissingProperties: false, whitelist: false });
  const problems = collectMessages(errors);

  const corsOrigins = parseCorsOrigins(env.CORS_ORIGINS, env.NODE_ENV, problems);

  if (problems.length > 0) {
    throw new EnvironmentValidationError(problems);
  }

  return {
    nodeEnv: env.NODE_ENV,
    port: env.PORT,
    databaseUrl: env.DATABASE_URL,
    jwtSecret: env.JWT_SECRET,
    corsOrigins,
    swaggerEnabled: env.SWAGGER_ENABLED ?? env.NODE_ENV !== NodeEnv.Production,
  };
}
