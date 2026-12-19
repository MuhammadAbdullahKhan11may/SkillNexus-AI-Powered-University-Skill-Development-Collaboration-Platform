import { Test } from '@nestjs/testing';
import type { AppConfigService } from '../src/config/app-config.service';
import { AppConfigModule } from '../src/config/app-config.module';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * Prisma 7 compatibility: loads the real generated client and the pg driver
 * adapter (no mocks).
 *
 * By default DATABASE_URL points at a closed port, so the check must fail fast
 * and cleanly. Set TEST_DATABASE_URL to a disposable database to also run the
 * live connectivity test; it only executes `SELECT 1` and changes nothing.
 */
describe('Prisma 7 + @prisma/adapter-pg (e2e)', () => {
  it('instantiates the generated client inside Nest DI', async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppConfigModule, PrismaModule] }).compile();
    const prisma = moduleRef.get(PrismaService);
    // Prisma 7's client constructor returns a Proxy, so `instanceof PrismaService`
    // is false by design; assert the DI-resolved instance and its behaviour instead.
    expect(prisma).toBeDefined();
    expect(moduleRef.get(PrismaService)).toBe(prisma);
    expect(typeof prisma.isDatabaseReachable).toBe('function');
    expect(typeof prisma.$queryRaw).toBe('function');
    await moduleRef.close();
  });

  it('reports an unreachable database without throwing', async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppConfigModule, PrismaModule] }).compile();
    const prisma = moduleRef.get(PrismaService);
    const started = Date.now();
    await expect(prisma.isDatabaseReachable()).resolves.toBe(false);
    expect(Date.now() - started).toBeLessThan(10_000);
    await moduleRef.close();
  });

  const liveUrl = process.env.TEST_DATABASE_URL;
  (liveUrl ? it : it.skip)('connects to a live PostgreSQL database (TEST_DATABASE_URL)', async () => {
    const prisma = new PrismaService({ databaseUrl: liveUrl } as AppConfigService);
    try {
      await expect(prisma.isDatabaseReachable()).resolves.toBe(true);
    } finally {
      await prisma.$disconnect();
    }
  });
});
