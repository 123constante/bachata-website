import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Below-fold tags that must only load when scrolled to (BRIEF-lazy-img-small).
const TAGS: ReadonlyArray<[file: string, tag: RegExp]> = [
  ['src/components/venue/VenueVideoEmbed.tsx', /<iframe\s+src=\{parsed\.embedUrl\}[\s\S]*?\/>/],
  ['src/modules/organiser/p3/r4/R4Home.tsx', /<img src=\{r\.teacher_photo_url\}[^\n]*\/>/],
  ['src/modules/organiser/p3/r4/R4TeamR2.tsx', /<img src=\{p\.avatarUrl\}[^\n]*\/>/],
  ['src/modules/going/GoingSheet.tsx', /<img src=\{p\.photo_url\}[^\n]*\/>/],
];

describe('imgLoadingSmall', () => {
  it.each(TAGS)('%s loads its below-fold tag lazily', (file, tag) => {
    const found = readFileSync(file, 'utf8').match(tag)?.[0];
    expect(found).toBeDefined();
    expect(found).toContain('loading="lazy"');
  });
});
