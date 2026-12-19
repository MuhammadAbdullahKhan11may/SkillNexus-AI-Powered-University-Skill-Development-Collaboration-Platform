import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'prisma/config';

// Prisma 7 no longer loads .env automatically. Load backend/.env when it
// exists; variables already set in the environment take precedence.
const envFile = join(__dirname, '.env');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  // `prisma db seed` runs the compiled, idempotent catalogue seed (no tsx/ts-node needed).
  migrations: { path: 'prisma/migrations', seed: 'npm run db:seed' },
  // Read directly (not via env()) so `prisma generate` / `prisma validate`
  // work without a database URL; migrate commands fail clearly if it is unset.
  datasource: { url: process.env.DATABASE_URL },
});
