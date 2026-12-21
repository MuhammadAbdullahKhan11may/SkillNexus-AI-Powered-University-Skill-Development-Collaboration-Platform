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
  // The CLI (migrate, seed) prefers DIRECT_URL: a non-pooled connection, which
  // migrations need for their advisory lock. A blank DIRECT_URL counts as unset.
  // The running app always uses DATABASE_URL (see src/prisma/prisma.service.ts).
  datasource: { url: process.env.DIRECT_URL || process.env.DATABASE_URL },
});
