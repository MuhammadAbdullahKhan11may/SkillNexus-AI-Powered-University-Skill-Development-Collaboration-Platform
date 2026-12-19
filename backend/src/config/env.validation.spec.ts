import { EnvironmentValidationError, NodeEnv, validateEnvironment } from './env.validation';

const SECRET = 'x'.repeat(32);
const valid = {
  NODE_ENV: 'development',
  PORT: '8000',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/skillnexus',
  JWT_SECRET: SECRET,
  CORS_ORIGINS: 'http://localhost:5173',
};

function problemsFor(env: Record<string, unknown>): string[] {
  try {
    validateEnvironment(env);
  } catch (error) {
    expect(error).toBeInstanceOf(EnvironmentValidationError);
    return (error as EnvironmentValidationError).problems;
  }
  throw new Error('Expected validation to fail');
}

describe('validateEnvironment', () => {
  it('accepts a complete configuration and normalizes values', () => {
    expect(validateEnvironment(valid)).toEqual({
      nodeEnv: NodeEnv.Development,
      port: 8000,
      databaseUrl: valid.DATABASE_URL,
      jwtSecret: SECRET,
      corsOrigins: ['http://localhost:5173'],
      swaggerEnabled: true,
    });
  });

  it('applies defaults for PORT, NODE_ENV and CORS outside production', () => {
    const config = validateEnvironment({ DATABASE_URL: valid.DATABASE_URL, JWT_SECRET: SECRET });
    expect(config.port).toBe(8000);
    expect(config.nodeEnv).toBe(NodeEnv.Development);
    expect(config.corsOrigins).toEqual(['http://localhost:5173']);
  });

  it('fails when DATABASE_URL is missing', () => {
    const { DATABASE_URL: _omit, ...env } = valid;
    expect(problemsFor(env)).toEqual(expect.arrayContaining([expect.stringMatching(/DATABASE_URL/)]));
  });

  it('fails when DATABASE_URL is not a PostgreSQL URL', () => {
    expect(problemsFor({ ...valid, DATABASE_URL: 'mysql://localhost/db' })).toEqual([
      'DATABASE_URL must be a postgresql:// connection string',
    ]);
  });

  it('fails when JWT_SECRET is missing or too short', () => {
    expect(problemsFor({ ...valid, JWT_SECRET: 'short' })).toEqual([
      'JWT_SECRET must be at least 32 characters long',
    ]);
    const { JWT_SECRET: _omit, ...env } = valid;
    expect(problemsFor(env).join(' ')).toMatch(/JWT_SECRET/);
  });

  it('never echoes secret values in error messages', () => {
    const secretUrl = 'mysql://admin:SuperSecretPassword@db/x';
    const error = (() => {
      try {
        validateEnvironment({ ...valid, DATABASE_URL: secretUrl, JWT_SECRET: 'tiny-secret' });
      } catch (e) {
        return e as Error;
      }
      return null;
    })();
    expect(error?.message).not.toContain('SuperSecretPassword');
    expect(error?.message).not.toContain('tiny-secret');
  });

  it('rejects invalid PORT and NODE_ENV values', () => {
    expect(problemsFor({ ...valid, PORT: '70000' })).toEqual(['PORT must be between 1 and 65535']);
    expect(problemsFor({ ...valid, PORT: 'abc' })[0]).toMatch(/PORT/);
    expect(problemsFor({ ...valid, NODE_ENV: 'staging' })[0]).toMatch(/NODE_ENV/);
  });

  it('rejects wildcard and malformed CORS origins', () => {
    expect(problemsFor({ ...valid, CORS_ORIGINS: '*' })).toEqual(['CORS_ORIGINS must not contain wildcards']);
    expect(problemsFor({ ...valid, CORS_ORIGINS: 'not a url' })[0]).toMatch(/invalid origin/);
    expect(problemsFor({ ...valid, CORS_ORIGINS: 'http://localhost:5173/app' })[0]).toMatch(/without paths/);
  });

  it('parses multiple CORS origins', () => {
    const config = validateEnvironment({
      ...valid,
      CORS_ORIGINS: 'http://localhost:5173, https://skillnexus.example.edu',
    });
    expect(config.corsOrigins).toEqual(['http://localhost:5173', 'https://skillnexus.example.edu']);
  });

  it('requires explicit CORS origins and disables Swagger by default in production', () => {
    expect(problemsFor({ ...valid, NODE_ENV: 'production', CORS_ORIGINS: '' })).toEqual([
      'CORS_ORIGINS is required when NODE_ENV=production',
    ]);
    const config = validateEnvironment({ ...valid, NODE_ENV: 'production' });
    expect(config.swaggerEnabled).toBe(false);
  });

  it('parses SWAGGER_ENABLED as a boolean', () => {
    expect(validateEnvironment({ ...valid, SWAGGER_ENABLED: 'false' }).swaggerEnabled).toBe(false);
    expect(problemsFor({ ...valid, SWAGGER_ENABLED: 'yes' })).toEqual(['SWAGGER_ENABLED must be true or false']);
  });
});
