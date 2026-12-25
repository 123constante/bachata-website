import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Top-of-screen pictures that must load straight away (BRIEF-lazy-img-top).
const TAGS: ReadonlyArray<[file: string, tag: RegExp, loading: string]> = [
  ['src/components/venue/VenueHeroMosaic.tsx', /<img\s+src=\{optimizedImageUrl\(src, 640\)\}[\s\S]*?\/>/, 'loading="eager"'],
  ['src/modules/organiser/p3/screens/DetailsScreen.tsx', /<BrokenImage className="p3-cover"[^\n]*\/>/, 'loading="eager"'],
  ['src/pages/VendorDetail.tsx', /<img\s+src=\{gallery\[0\] \|\| FALLBACK_IMAGE\}[\s\S]*?\/>/, 'loading="eager"'],
  ['src/pages/OrganiserProfile.tsx', /<img src=\{optimizedImageUrl\(avatarUrl,[^\n]*\/>/, 'loading="eager"'],
  ['src/pages/Tonight.tsx', /<img\s+src=\{event\.image\}[\s\S]*?\/>/, "loading={index < 2 ? 'eager' : 'lazy'}"],
  ['src/components/account/profiles/SideAvatar.tsx', /<PersonAvatar[\s\S]*?\/>/, 'loading="eager"'],
];

describe('imgLoadingTop', () => {
  it.each(TAGS)('%s does not lazy-load its top picture', (file, tag, loading) => {
    const found = readFileSync(file, 'utf8').match(tag)?.[0];
    expect(found).toBeDefined();
    expect(found).toContain(loading);
  });
});
