import { readFileSync } from 'node:fs';
import { describe, it, expect, vi } from 'vitest';
import { assetsHeadersFile, matchRedirect } from '../workers/redirects';
import { assetMiss, revalidateBoth, toCloudflareCacheHeaders, withHsts } from '../workers/gateway';
import { imageError } from '../workers/images';
// @ts-expect-error plain .mjs module, no types
import * as cfEnv from '../scripts/cf-deploy-env.mjs';

// docs/briefs/cf-headers.md (brief/cf-headers). Each block fails on main 1c2b5ef.
const SITE = 'https://www.bachatacalendar.co.uk';
const HSTS = 'max-age=63072000';
const hsts = (r: Response) => r.headers.get('strict-transport-security');

describe('A. HSTS on every Worker answer, as live Vercel sends it', () => {
  it('_headers gives every static file HSTS (no includeSubDomains, no preload)', () => {
    const file = assetsHeadersFile();
    expect(file).toMatch(/^\/\*\n {2}Strict-Transport-Security: max-age=63072000$/m);
    expect(file).not.toMatch(/includeSubDomains|preload/i);
  });

  it.each([
    ['a page', async () => new Response('<html>', { headers: { 'content-type': 'text/html' } })],
    ['a redirect', async () => {
      const r = matchRedirect('/london', '');
      return new Response(null, { status: r?.status ?? 308, headers: { Location: r?.location ?? '/' } });
    }],
    ['a middleware answer', async () => toCloudflareCacheHeaders(Response.redirect(`${SITE}/x`, 307), '/x', { defaultCacheControl: true })],
    ['an image error', async () => imageError(400, 'bad')],
    ['an image 302', async () => new Response(null, { status: 302, headers: { location: 'https://x.test/a.png' } })],
    ['an /assets miss', async () => assetMiss(new Request(`${SITE}/assets/old.js`), false, vi.fn())],
    ['the 508 loop answer', async () =>
      revalidateBoth(new Request(`${SITE}/api/revalidate`, { method: 'POST', headers: { 'x-cf-hop': '1' } }), vi.fn(), vi.fn())],
  ])('withHsts adds it to %s and keeps status and headers', async (_l, make) => {
    const before = await make();
    const out = withHsts(before);
    expect(hsts(out)).toBe(HSTS);
    expect(out.status).toBe(before.status);
    for (const [k, v] of before.headers) expect(out.headers.get(k)).toBe(v);
  });

  it('the Gateway entry wraps every route in withHsts (one exit)', () => {
    const src = readFileSync('workers/app.ts', 'utf8');
    const gw = src.slice(src.indexOf('export default class Gateway'));
    expect(gw).toMatch(/async fetch\(request: Request\): Promise<Response> \{\s*return withHsts\(withGeo\(request, await this\.#route\(request\)\)\);\s*\}/);
    expect(gw.match(/async fetch\(/g)).toHaveLength(1);
  });
});

describe('B. default Cache-Control, as Vercel sends it', () => {
  const cc = (r: Response) => r.headers.get('cache-control');
  const cdn = (r: Response) => r.headers.get('cloudflare-cdn-cache-control');

  it('an app or middleware answer with none gets public, max-age=0, must-revalidate', () => {
    const out = toCloudflareCacheHeaders(new Response('terms'), '/terms', { defaultCacheControl: true });
    expect(cc(out)).toBe('public, max-age=0, must-revalidate');
    expect(cdn(out)).toBe('no-store');
  });
  it('an existing value is never replaced', () => {
    const out = toCloudflareCacheHeaders(
      new Response('x', { headers: { 'cache-control': 'public, s-maxage=300' } }),
      '/event/1',
      { defaultCacheControl: true },
    );
    expect(cc(out)).toBe('public, s-maxage=300');
    expect(cdn(out)).toBeNull();
  });
  it('without the option nothing is added', () => {
    expect(cc(toCloudflareCacheHeaders(new Response('x'), '/terms'))).toBeNull();
  });
  it('render and middleware in workers/app.ts ask for the default', () => {
    const src = readFileSync('workers/app.ts', 'utf8');
    expect(src.match(/toCloudflareCacheHeaders\([^)]*\{ defaultCacheControl: true \}\)/g)).toHaveLength(2);
  });
});

describe('C. runtime secrets from GitHub when the pull gives [SENSITIVE]', () => {
  const three = ['SUPABASE_SERVICE_ROLE_KEY', 'REVALIDATE_SECRET', 'OG_BAKE_SECRET'];
  const pulled = () =>
    cfEnv.parseDotenv(`SUPABASE_URL=u\nSUPABASE_ANON_KEY=k\n${three.map((n) => `${n}="[SENSITIVE]"`).join('\n')}\n`);

  it.each(three)('%s comes from the GitHub secret of the same name', (name) => {
    const r = cfEnv.splitEnv(pulled(), { [name]: `gh-${name}` });
    expect(r.secrets[name]).toBe(`gh-${name}`);
  });
  it('a [SENSITIVE] or empty fallback is still never uploaded', () => {
    const env = Object.fromEntries(three.map((n, i) => [n, i ? '' : '[SENSITIVE]']));
    const r = cfEnv.splitEnv(pulled(), env);
    for (const n of three) expect(r.secrets).not.toHaveProperty(n);
  });
  it('REVALIDATE_SECRET from GitHub satisfies the origin requirement', () => {
    expect(cfEnv.splitEnv(pulled(), { CF_VERCEL_ORIGIN: '1' }).code).toBe(1);
    expect(cfEnv.splitEnv(pulled(), { CF_VERCEL_ORIGIN: '1', REVALIDATE_SECRET: 'gh' }).code).toBe(0);
  });
  it('the workflow passes the three to the split step, from secrets.<SAME NAME>', () => {
    const wf = readFileSync('.github/workflows/deploy-cloudflare.yml', 'utf8');
    const step = wf.slice(wf.indexOf('IO_HEALTH_SECRET: ${{'), wf.indexOf('scripts/cf-deploy-env.mjs --in'));
    for (const n of three) expect(step).toContain(`${n}: \${{ secrets.${n} }}`);
  });
  it('the register has an entry for each, read only by deploy-cloudflare.yml', () => {
    const reg = JSON.parse(readFileSync('.github/automation/secrets-register.json', 'utf8'));
    for (const n of three) {
      const e = reg.entries.find((x: { name: string }) => x.name === n);
      expect(e?.readers_allowed).toContain('deploy-cloudflare.yml');
      expect(reg.tier_a).toContain(n);
    }
  });
});
