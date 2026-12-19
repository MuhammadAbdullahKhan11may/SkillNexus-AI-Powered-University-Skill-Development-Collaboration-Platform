import type { PrismaService } from '../src/prisma/prisma.service';

/** The integration-test guard must refuse every database except `skillnexus_test`. */
describe('integration test database guard', () => {
  const original = process.env.TEST_DATABASE_URL;
  afterEach(() => {
    process.env.TEST_DATABASE_URL = original;
    jest.resetModules();
  });

  const load = (url: string | undefined) => {
    process.env.TEST_DATABASE_URL = url;
    let mod!: typeof import('./utils/test-db');
    jest.isolateModules(() => {
      mod = require('./utils/test-db');
    });
    return mod;
  };

  it.each([
    'postgresql://u:p@localhost:5432/skillnexus',
    'postgresql://u:p@localhost:5432/skillnexus_test_copy',
    'postgresql://u:p@localhost:5432/postgres',
  ])('refuses a URL that does not name skillnexus_test: %s', async (url) => {
    await expect(load(url).connectTestDatabase()).rejects.toThrow(/Refusing to run/);
  });

  it('refuses when the live connection reports a different database', async () => {
    const { assertTestDatabase } = load(undefined);
    const fake = { $queryRaw: async () => [{ db: 'skillnexus' }], $disconnect: async () => undefined } as unknown as PrismaService;
    await expect(assertTestDatabase(fake)).rejects.toThrow(/connected database is "skillnexus"/);
  });

  it('refuses cleanup on a non-test database', async () => {
    const { deleteTestUsers } = load(undefined);
    const deleteMany = jest.fn();
    const fake = {
      $queryRaw: async () => [{ db: 'skillnexus' }],
      $disconnect: async () => undefined,
      user: { findMany: jest.fn(), deleteMany },
    } as unknown as PrismaService;
    await expect(deleteTestUsers(fake, 'x.test')).rejects.toThrow(/Refusing to run/);
    expect(deleteMany).not.toHaveBeenCalled();
  });
});
