// @vitest-environment jsdom
/**
 * Role pages keep their grounds and carry no hard-coded role-page href; splitInstagramWebsite rules.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { splitInstagramWebsite } from '@/components/dj/djContacts';

describe('role pages use the bar and the role grounds', () => {
  const read = (f: string) => readFileSync(path.join(process.cwd(), f), 'utf8');
  it('dancer page: dancer ground; DJ page: dj ground, no floating Share', () => {
    expect(read('src/pages/DancerProfile.tsx')).toContain('gradientPalette="dancer"');
    const dj = read('src/pages/DJProfile.tsx');
    expect(dj).toContain('gradientPalette="dj"');
    expect(dj).toContain('data-testid="dj-head"');
    expect(dj).not.toMatch(/className="[^"]*\b(fixed|absolute)\b/);
  });
  it('no hard-coded role label or role-page href on these pages', () => {
    for (const f of ['src/pages/DancerProfile.tsx', 'src/pages/DJProfile.tsx', 'src/modules/person-page/AlsoRoles.tsx']) {
      expect(read(f)).not.toMatch(/['"`]\/(teachers)\//);
    }
  });
});

describe('splitInstagramWebsite', () => {
  it.each([
    [null, 'https://www.instagram.com/oreo', 'https://www.instagram.com/oreo', null],
    // A link to no person (home page, explore, a post) is dropped, never an "Instagram" button.
    [null, 'www.instagram.com', null, null],
    [null, 'https://instagram.com/', null, null],
    [null, 'https://www.instagram.com/explore/tags/bachata', null, null],
    [null, 'https://www.instagram.com/p/Cx1abc/', null, null],
    [null, 'https://instagram.com/reel/Cx1abc', null, null],
    [null, 'https://instagram.com/reels/Cx1abc', null, null],
    [null, 'https://instagram.com/stories/oreo/123', null, null],
    [null, 'https://instagram.com/tv/Cx1abc', null, null],
    ['@oreo', 'https://instagram.com/explore', '@oreo', null],
    // A handle segment makes it the Instagram contact; m. host recognised.
    [null, 'https://m.instagram.com/oreo', 'https://m.instagram.com/oreo', null],
    [null, 'HTTPS://Instagram.com/Oreo.DJ?igsh=x', 'HTTPS://Instagram.com/Oreo.DJ?igsh=x', null],
    [null, 'instagram.com/oreo_dj/', 'instagram.com/oreo_dj/', null],
    [null, 'https://instagram.com.evil.com/oreo', null, 'https://instagram.com.evil.com/oreo'],
    ['https://instagram.com/a', 'https://instagram.com/b', 'https://instagram.com/a', null],
    [null, 'https://oreo.dj', null, 'https://oreo.dj'],
    [null, null, null, null],
  ])('ig=%s web=%s', (ig, web, outIg, outWeb) => {
    expect(splitInstagramWebsite(ig, web)).toEqual({ instagram: outIg, website: outWeb });
  });
});
