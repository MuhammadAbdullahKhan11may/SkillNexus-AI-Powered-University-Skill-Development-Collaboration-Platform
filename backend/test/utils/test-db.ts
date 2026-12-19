import type { AppConfigService } from '../../src/config/app-config.service';
import { PrismaService } from '../../src/prisma/prisma.service';

/** The only database integration tests may write to or clean up. */
export const TEST_DATABASE_NAME = 'skillnexus_test';
const testDatabaseUrl = process.env.TEST_DATABASE_URL;

/** Integration suites run only when TEST_DATABASE_URL is configured (env or backend/.env.test). */
export const describeDb = testDatabaseUrl ? describe : describe.skip;

/** Real bcrypt (cost 12) and PostgreSQL round-trips make integration tests slower than unit tests. */
if (testDatabaseUrl) jest.setTimeout(60_000);

/**
 * Connects to the test database and refuses to continue unless both the URL
 * and the live server agree that it is exactly `skillnexus_test`. This guard
 * protects the development database from destructive test setup.
 */
export async function connectTestDatabase(): Promise<PrismaService> {
  if (!testDatabaseUrl) throw new Error('TEST_DATABASE_URL is not set.');
  if (decodeURIComponent(new URL(testDatabaseUrl).pathname.replace(/^\//, '')) !== TEST_DATABASE_NAME) {
    throw new Error(`Refusing to run: TEST_DATABASE_URL must point at "${TEST_DATABASE_NAME}".`);
  }
  const prisma = new PrismaService({ databaseUrl: testDatabaseUrl } as AppConfigService);
  await assertTestDatabase(prisma);
  return prisma;
}

export async function assertTestDatabase(prisma: PrismaService): Promise<void> {
  const [row] = await prisma.$queryRaw<Array<{ db: string }>>`SELECT current_database() AS db`;
  if (row?.db !== TEST_DATABASE_NAME) {
    await prisma.$disconnect();
    throw new Error(`Refusing to run: connected database is "${row?.db}", not "${TEST_DATABASE_NAME}".`);
  }
}

/**
 * Deletes the users (and all their data) whose e-mail ends with `@<domain>`.
 * Each suite uses its own domain, so suites never touch each other's rows.
 * Order respects the RESTRICT foreign keys (projects → owner, roadmaps → analysis).
 */
export async function deleteTestUsers(prisma: PrismaService, domain: string): Promise<void> {
  await assertTestDatabase(prisma);
  const users = await prisma.user.findMany({ where: { email: { endsWith: `@${domain}` } }, select: { id: true } });
  const ids = users.map((u) => u.id);
  if (ids.length === 0) return;
  await prisma.$transaction([
    prisma.project.deleteMany({ where: { ownerId: { in: ids } } }),
    prisma.roadmap.deleteMany({ where: { userId: { in: ids } } }),
    prisma.skillGapAnalysis.deleteMany({ where: { userId: { in: ids } } }),
    prisma.user.deleteMany({ where: { id: { in: ids } } }),
  ]);
}
