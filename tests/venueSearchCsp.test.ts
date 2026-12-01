import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy } from '../app/csp';

const connect = (csp: string): string[] => (csp.split(';').map((d) => d.trim()).find((d) => d.startsWith('connect-src ')) ?? '').split(/\s+/).slice(1);

describe('venue name search (Photon) vs CSP connect-src', () => {
  it('header form permits photon.komoot.io', () => {
    expect(connect(contentSecurityPolicy('n'))).toContain('https://photon.komoot.io');
  });
  it('meta form permits photon.komoot.io', () => {
    expect(connect(contentSecurityPolicy('n', { forMeta: true }))).toContain('https://photon.komoot.io');
  });
  it('does not open a wildcard komoot host', () => {
    expect(connect(contentSecurityPolicy('n')).some((s) => s.includes('*.komoot'))).toBe(false);
  });
});
