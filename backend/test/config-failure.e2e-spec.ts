import { Test } from '@nestjs/testing';

/**
 * Loads a fresh copy of AppModule with a modified environment and tries to
 * compile it. Configuration is validated while the module graph is built, so
 * an invalid environment must stop the application from starting.
 */
async function compileWithEnv(overrides: Record<string, string | undefined>): Promise<void> {
  const saved = { ...process.env };
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    let FreshAppModule: unknown;
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      FreshAppModule = require('../src/app.module').AppModule;
    });
    const moduleRef = await Test.createTestingModule({
      imports: [FreshAppModule as never],
    }).compile();
    await moduleRef.close();
  } finally {
    process.env = saved;
  }
}

describe('Environment configuration failure (e2e)', () => {
  it('starts with a valid environment', async () => {
    await expect(compileWithEnv({})).resolves.toBeUndefined();
  });

  it('refuses to start without DATABASE_URL', async () => {
    await expect(compileWithEnv({ DATABASE_URL: undefined })).rejects.toThrow(/DATABASE_URL/);
  });

  it('refuses to start with a weak JWT_SECRET, without echoing it', async () => {
    const attempt = compileWithEnv({ JWT_SECRET: 'weak-secret-value' });
    await expect(attempt).rejects.toThrow(/JWT_SECRET must be at least 32 characters/);
    await expect(attempt).rejects.not.toThrow(/weak-secret-value/);
  });

  it('refuses to start with a wildcard CORS origin', async () => {
    await expect(compileWithEnv({ CORS_ORIGINS: '*' })).rejects.toThrow(/wildcards/);
  });
});
