import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('/city/:slug/teachers server head', () => {
  it('app/routes.ts registers it inside the PEOPLE_SSR gate, after city/:slug and before the catchall', () => {
    const src = readFileSync('app/routes.ts', 'utf8');
    const gate = src.indexOf('process.env.VITE_ENABLE_PEOPLE_SSR === "true"');
    const reg = src.indexOf('route("city/:slug/teachers", "routes/city.teachers.tsx")');
    expect(gate).toBeGreaterThan(-1);
    expect(reg).toBeGreaterThan(gate);
    expect(reg).toBeLessThan(src.indexOf('"*"', reg) === -1 ? Infinity : src.indexOf('"*"', reg));
  });

  it('London gives the teachers title and canonical', async () => {
    const mod = await import('../app/routes/city.teachers.tsx');
    const tags = mod.meta({ params: { slug: 'london-gb' } } as never) as Array<Record<string, string>>;
    expect(tags.find((t) => t.title)?.title).toContain('Bachata Teachers in London');
    expect(tags.find((t) => t.rel === 'canonical')?.href).toBe('https://www.bachatacalendar.co.uk/city/london-gb/teachers');
  });

  it('a second slug is noindex with a self canonical, never London', async () => {
    const mod = await import('../app/routes/city.teachers.tsx');
    const tags = mod.meta({ params: { slug: 'majorca-es' } } as never) as Array<Record<string, string>>;
    const canon = tags.find((t) => t.rel === 'canonical')?.href;
    expect(canon).not.toBe('https://www.bachatacalendar.co.uk/city/london-gb/teachers');
    expect(canon).toBe('https://www.bachatacalendar.co.uk/city/majorca-es/teachers');
    expect(tags.find((t) => t.name === 'robots')?.content).toContain('noindex');
  });

  it('missing params does not throw', async () => {
    const mod = await import('../app/routes/city.teachers.tsx');
    for (const params of [{ slug: 'nowhere-xx' }, {}, undefined]) {
      expect(() => mod.meta({ params } as never)).not.toThrow();
    }
  });
});
