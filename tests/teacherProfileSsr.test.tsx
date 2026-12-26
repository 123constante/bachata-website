// @vitest-environment node
/**
 * /teachers/:slug is readable without JavaScript: the server render of the real
 * route (app/routes/teachers.tsx), fed by its real loader, holds the teacher's
 * name in an H1 and the profile text. A failed read still loads the page (never
 * edge-cached); a missing teacher is a 404.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import type { ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter, Routes, Route } from 'react-router';

const ID = '6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b';
const SLUG = 'maria-lopez';
const NAME = 'Maria Lopez';
const JOURNEY = 'I started dancing bachata in Santo Domingo.';

const rpc = vi.fn();
vi.mock('@/integrations/supabase/client', () => {
  const query = {
    select: () => query,
    eq: () => query,
    maybeSingle: async () => ({ data: { id: ID, slug: SLUG }, error: null }),
  };
  return { supabase: { rpc: (...args: unknown[]) => rpc(...args), from: () => query, auth: {} } };
});

const row = {
  entity_id: ID,
  display_name: NAME,
  first_name: 'Maria',
  surname: 'Lopez',
  city: 'Leeds',
  journey: JOURNEY,
};

let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

beforeAll(() => {
  vi.stubEnv('VITE_ENABLE_TEACHER_DETAIL', 'true');
});
afterAll(() => {
  vi.unstubAllEnvs();
});
beforeEach(() => {
  rpc.mockReset();
  consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  consoleErrorSpy.mockRestore();
});

type Loaded = { data: { dehydratedState: { queries: { queryKey: unknown[] }[] }; entityName?: string }; init?: ResponseInit };

async function load(): Promise<Loaded> {
  const { loader } = await import('../app/routes/teachers');
  const args = { params: { id: SLUG }, request: new Request(`https://example.test/teachers/${SLUG}`) };
  return (await loader(args as never)) as unknown as Loaded;
}

const cacheTag = (loaded: Loaded) => new Headers(loaded.init?.headers).get('Vercel-Cache-Tag');
const queryKeys = (loaded: Loaded) => loaded.data.dehydratedState.queries.map((q) => q.queryKey);

async function render(loaderData: unknown): Promise<string> {
  const { AppProviders, createQueryClient } = await import('@/App');
  const { default: TeacherRoute } = await import('../app/routes/teachers');
  const { CityProvider } = await import('@/contexts/CityContext');
  const { SearchProvider } = await import('@/components/search/SearchProvider');
  const Route_ = TeacherRoute as unknown as (p: { loaderData: unknown; params: { id: string } }) => ReactElement;
  const tree = (
    <AppProviders client={createQueryClient()}>
      <StaticRouter location={`/teachers/${SLUG}`}>
        <CityProvider>
          <SearchProvider>
            <Routes>
              <Route path="/teachers/:id" element={<Route_ loaderData={loaderData} params={{ id: SLUG }} />} />
            </Routes>
          </SearchProvider>
        </CityProvider>
      </StaticRouter>
    </AppProviders>
  );
  let html = renderToString(tree);
  for (let pass = 0; pass < 8; pass++) {
    await vi.dynamicImportSettled();
    html = renderToString(tree);
  }
  return html;
}

const H1_WITH_NAME = new RegExp(`<h1[^>]*>(?:(?!</h1>)[\\s\\S])*${NAME}`);

describe('SSR: /teachers/:slug', { timeout: 30_000 }, () => {
  it('server HTML holds the name in an H1 and the profile text', async () => {
    rpc.mockResolvedValue({ data: [row], error: null });
    const loaded = await load();
    expect(queryKeys(loaded)).toContainEqual(['teacher-profile', ID]);
    expect(loaded.data.entityName).toBe(NAME);
    expect(cacheTag(loaded)).toBeTruthy();

    const html = await render(loaded.data);
    expect(html).toMatch(H1_WITH_NAME);
    expect(html).toContain(JOURNEY);
  });

  it('a phone number in the RPC row never reaches the server HTML or the dehydrated state', async () => {
    const PHONE = '+447700900123';
    rpc.mockResolvedValue({ data: [{ ...row, phone: PHONE }], error: null });
    const loaded = await load();
    expect(queryKeys(loaded)).toContainEqual(['teacher-profile', ID]);
    expect(JSON.stringify(loaded.data)).not.toContain(PHONE);

    const html = await render(loaded.data);
    expect(html).toMatch(H1_WITH_NAME);
    expect(html).not.toContain(PHONE);
  });

  it('a failed read still loads the page, with no teacher data and no edge cache', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'connection reset' } });
    const loaded = await load();
    expect(queryKeys(loaded)).not.toContainEqual(['teacher-profile', ID]);
    expect(cacheTag(loaded)).toBeNull();

    const html = await render(loaded.data);
    expect(html).not.toContain('Teacher not found');
    expect(html).not.toContain(JOURNEY);
  });

  it('a teacher that does not exist is a 404', async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    await expect(load()).rejects.toMatchObject({ status: 404 });
  });
});
