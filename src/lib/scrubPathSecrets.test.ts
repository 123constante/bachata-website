import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createReporter } from './clientErrorReporter';
import { scrubPathSecrets } from './scrubPathSecrets';

// Every :token / :code route in AnimatedRoutes.tsx, with a token that is not hex.
const routes = [...readFileSync('src/components/AnimatedRoutes.tsx', 'utf8').matchAll(/path="(\/[^"]*\/):(?:token|code)"/g)].map((m) => m[1]);
const secret = 'Zq-9_xK2mPw';

describe('token routes', () => {
  it('finds the routes', () => expect(routes.length).toBeGreaterThanOrEqual(12));
  it.each(routes)('%s: neither report carries the token', (prefix) => {
    expect(scrubPathSecrets(prefix + secret)).toBe(`${prefix}<token>`);
    const sent: Array<{ p_route: string }> = [];
    const r = createReporter({ send: (x) => { sent.push(x as never); }, enabled: () => true, pathname: () => prefix + secret, release: 'x' });
    r.report('error', new Error(`failed at ${prefix}${secret}`));
    expect(sent[0].p_route).toBe(`${prefix}<token>`);
    expect(JSON.stringify(sent)).not.toContain(secret);
  });
  it('leaves other paths alone', () => {
    for (const p of ['/event/abc123', '/raffle', '/claim', '/dancers/some-name']) expect(scrubPathSecrets(p)).toBe(p);
  });
});
