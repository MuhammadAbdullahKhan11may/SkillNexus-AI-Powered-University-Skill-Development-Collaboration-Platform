/**
 * Idempotent catalogue seed: 27 skills, 8 interests, 6 careers and their
 * required skills. Safe to run repeatedly — every write is an upsert keyed on a
 * natural unique key, and nothing is ever deleted. No user data is created.
 *
 * Run with `npm run db:seed` (builds first, then runs the compiled script).
 */
import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { CAREERS, INTEREST_NAMES, SKILL_NAMES } from './catalogue';

/** Interactive-transaction timeout for the seed (Prisma's default is 5000 ms). */
export const SEED_TRANSACTION_TIMEOUT_MS = 30_000;

export async function seedCatalogue(prisma: PrismaClient): Promise<void> {
  // About 70 sequential queries run in one transaction. Prisma's default 5 s
  // limit is too short over a high-latency link (e.g. to a distant Neon region).
  await prisma.$transaction(async (tx) => {
    // Sequential upserts keep auto-increment ids in catalogue order on first run.
    for (const name of SKILL_NAMES) {
      await tx.skill.upsert({ where: { name }, update: {}, create: { name } });
    }
    for (const name of INTEREST_NAMES) {
      await tx.interest.upsert({ where: { name }, update: {}, create: { name } });
    }

    const skillIds = new Map(
      (await tx.skill.findMany({ select: { id: true, name: true } })).map((s) => [s.name, s.id]),
    );

    for (const [displayOrder, career] of CAREERS.entries()) {
      const data = {
        title: career.title,
        description: career.description,
        category: career.category,
        color: career.color,
        icon: career.icon,
        displayOrder,
      };
      await tx.career.upsert({ where: { id: career.id }, update: data, create: { id: career.id, ...data } });

      for (const [position, required] of career.required.entries()) {
        const skillId = skillIds.get(required.name);
        if (skillId === undefined) {
          throw new Error(`Career "${career.id}" requires unknown skill "${required.name}".`);
        }
        await tx.careerSkill.upsert({
          where: { careerId_skillId: { careerId: career.id, skillId } },
          update: { requiredLevel: required.level, position },
          create: { careerId: career.id, skillId, requiredLevel: required.level, position },
        });
      }
    }
  }, { timeout: SEED_TRANSACTION_TIMEOUT_MS });
}

async function main(): Promise<void> {
  const envFile = join(__dirname, '..', '..', '.env');
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  // Prefer the direct (non-pooled) connection, like the Prisma CLI in prisma.config.ts.
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!connectionString) throw new Error('Neither DIRECT_URL nor DATABASE_URL is set.');

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    await seedCatalogue(prisma);
    const [skills, interests, careers, careerSkills] = await Promise.all([
      prisma.skill.count(),
      prisma.interest.count(),
      prisma.career.count(),
      prisma.careerSkill.count(),
    ]);
    console.log(`Catalogue seeded: ${skills} skills, ${interests} interests, ${careers} careers, ${careerSkills} career skills.`);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error('Seed failed:', error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
