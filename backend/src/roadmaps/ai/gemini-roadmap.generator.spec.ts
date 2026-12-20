import type { RoadmapGenerationContext } from '../roadmap-generator';
import type { AiProvider } from './ai-provider';
import { GeminiRoadmapGenerator } from './gemini-roadmap.generator';

const ML = 'https://scikit-learn.org/stable/user_guide.html';

const context = (items: Array<{ name: string; current: number; target: number; status: string }>) =>
  ({
    userId: 'u1',
    analysis: { id: 'a1', careerId: 'data-scientist', careerTitle: 'Data Scientist', items },
    skills: [],
    interests: [],
  }) as unknown as RoadmapGenerationContext;

const gaps = context([
  { name: 'Python', current: 4, target: 4, status: 'matched' },
  { name: 'Machine Learning', current: 2, target: 4, status: 'below' },
  { name: 'Data Visualization', current: 0, target: 3, status: 'missing' },
]);

const valid = (extra: object = {}) =>
  JSON.stringify({ steps: [{ title: 'ML', description: 'Train models.', duration: '2 weeks', resources: [{ title: 'sk', url: ML }], ...extra }] });

const seq = (...outs: Array<string | Error>) => {
  const p = {
    calls: 0,
    async generateJson() {
      const o = outs[Math.min(p.calls++, outs.length - 1)];
      if (o instanceof Error) throw o;
      return o;
    },
  };
  return p satisfies AiProvider & { calls: number };
};

const gen = (p: AiProvider, timeout = 25_000) => new GeminiRoadmapGenerator(p, timeout, 1);

describe('GeminiRoadmapGenerator', () => {
  it('returns valid output as { steps }', async () => {
    const out = await gen(seq(valid())).generate(gaps);
    expect(out.steps).toHaveLength(1);
    expect(out.steps[0].resources[0].url).toBe(ML);
  });

  it('retries once with a repair prompt when the JSON is malformed', async () => {
    const p = seq('not json', valid());
    const out = await gen(p).generate(gaps);
    expect(p.calls).toBe(2);
    expect(out.steps).toHaveLength(1);
  });

  it('gives 503 after two invalid outputs', async () => {
    const p = seq('nope', '{"steps":[]}');
    await expect(gen(p).generate(gaps)).rejects.toMatchObject({ status: 503 });
    expect(p.calls).toBe(2);
  });

  it('gives 503 on a provider error without retrying', async () => {
    const p = seq(new Error('quota exceeded'));
    await expect(gen(p).generate(gaps)).rejects.toMatchObject({ status: 503 });
    expect(p.calls).toBe(1);
  });

  it('retries a temporary 503 "high demand" and then succeeds', async () => {
    const p = seq(new Error('503 UNAVAILABLE: high demand'), new Error('503 UNAVAILABLE: high demand'), valid());
    const out = await gen(p).generate(gaps);
    expect(p.calls).toBe(3);
    expect(out.steps).toHaveLength(1);
  });

  it('gives 503 after 3 tries of persistent overload', async () => {
    const p = seq(new Error('503 UNAVAILABLE: high demand'));
    await expect(gen(p).generate(gaps)).rejects.toMatchObject({ status: 503 });
    expect(p.calls).toBe(3);
  });

  it('gives 503 on timeout', async () => {
    const slow: AiProvider = { generateJson: () => new Promise(() => undefined) };
    await expect(gen(slow, 50).generate(gaps)).rejects.toMatchObject({ status: 503 });
  });

  it('removes links outside the allowed list', async () => {
    const bad = JSON.stringify({
      steps: [{ title: 'ML', description: 'd', duration: '1 week', resources: [{ title: 'ok', url: ML }, { title: 'fake', url: 'https://made-up.example/x' }] }],
    });
    const out = await gen(seq(bad)).generate(gaps);
    expect(out.steps[0].resources.map((r) => r.url)).toEqual([ML]);
  });

  it('strips HTML from text', async () => {
    const out = await gen(seq(valid({ description: '<b>Train</b> <script>x</script>models' }))).generate(gaps);
    expect(out.steps[0].description).not.toMatch(/[<>]/);
  });

  it('rejects more than 8 steps', async () => {
    const many = JSON.stringify({ steps: Array.from({ length: 9 }, () => ({ title: 't', description: 'd', duration: '1 week', resources: [] })) });
    await expect(gen(seq(many)).generate(gaps)).rejects.toMatchObject({ status: 503 });
  });

  it('gives 409 when every skill already meets the target', async () => {
    const done = context([{ name: 'Python', current: 4, target: 4, status: 'matched' }]);
    await expect(gen(seq(valid())).generate(done)).rejects.toMatchObject({ status: 409 });
  });

  it('never leaks provider error details to the client', async () => {
    const p = seq(new Error('secret-key-abc exploded'));
    await expect(gen(p).generate(gaps)).rejects.toMatchObject({ detail: expect.not.stringContaining('secret') });
  });
});
