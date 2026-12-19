import type { Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { PrismaService } from '../../src/prisma/prisma.service';

export interface TestAppOptions {
  /** Replaces PrismaService (omit to use the real client). */
  prisma?: Partial<PrismaService>;
  /** Test-only controllers mounted under the global prefix. */
  controllers?: Type[];
  /** Additional provider overrides, e.g. a capturing password-reset mailer. */
  overrides?: Array<{ provide: unknown; useValue: unknown }>;
}

/** Builds the application exactly like main.ts does (same configureApp pipeline). */
export async function createTestApp(options: TestAppOptions = {}): Promise<NestExpressApplication> {
  const builder = Test.createTestingModule({
    imports: [AppModule],
    controllers: options.controllers ?? [],
  });
  if (options.prisma) {
    builder.overrideProvider(PrismaService).useValue(options.prisma);
  }
  for (const override of options.overrides ?? []) {
    builder.overrideProvider(override.provide).useValue(override.useValue);
  }
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ bodyParser: false, logger: false });
  configureApp(app);
  await app.init();
  return app;
}
