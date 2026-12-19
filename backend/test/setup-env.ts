/**
 * Deterministic test environment (Jest `setupFiles`). Runs before each test
 * file is loaded, so ConfigModule validation sees these values. The `.env`
 * file is ignored when NODE_ENV=test.
 *
 * DATABASE_URL deliberately points at a closed local port: tests never touch
 * a real database unless a test opts in explicitly.
 */
process.env.NODE_ENV = 'test';
process.env.PORT = '8000';
process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/skillnexus_test';
process.env.JWT_SECRET = 'test-only-secret-not-used-outside-the-test-suite-0123456789';
process.env.CORS_ORIGINS = 'http://localhost:5173';
process.env.SWAGGER_ENABLED = 'true';

// Integration tests: TEST_DATABASE_URL may come from the environment or from the
// git-ignored backend/.env.test. It must name the dedicated `skillnexus_test`
// database (enforced in test/utils/test-db.ts). Already-set variables win.
{
  const { existsSync } = require('node:fs') as typeof import('node:fs');
  const { join } = require('node:path') as typeof import('node:path');
  const testEnv = join(__dirname, '..', '.env.test');
  if (!process.env.TEST_DATABASE_URL && existsSync(testEnv)) {
    // Jest gives each test file its own process.env copy, so assign parsed values directly.
    const { parseEnv } = require('node:util') as typeof import('node:util');
    const { readFileSync } = require('node:fs') as typeof import('node:fs');
    const value = parseEnv(readFileSync(testEnv, 'utf8')).TEST_DATABASE_URL;
    if (value) process.env.TEST_DATABASE_URL = value;
  }
}
