import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const src = (p: string) => readFileSync(resolve(__dirname, '../../', p), 'utf8');

// Each file: patterns that must no longer carry a bare 60px header offset.
const CASES: Array<[string, RegExp[]]> = [
  ['modules/event-page/bento/BentoPage.tsx', [/top-\[60px\]/]],
  ['components/BottomNav.tsx', [/top-\[60px\]/]],
  ['components/profile/ProfileEntryRouter.tsx', [/top-\[60px\]/]],
  ['components/seo/classes/ClassesTwoDoors.tsx', [/top-\[60px\]/, /scroll-mt-\[60px\]/]],
  ['components/search/HeaderSearch.tsx', [/top-\[60px\]/]],
  ['pages/FestivalDetail.tsx', [/top-\[60px\] z-30/]],
  ['pages/Venues.tsx', [/top-\[60px\]/]],
  ['pages/Organisers.tsx', [/100s?vh - 60px/]],
  ['index.css', [/100s?vh - 60px/]],
  ['components/layout/GlobalLayout.tsx', [/top-\[101px\]/, /top-\[181px\]/]],
  ['components/raffles/RaffleRedesignA.css', [/scroll-margin-top:118px/]],
];

describe('navV3 header offsets read --app-header-h', () => {
  it.each(CASES)('%s has no bare 60px header offset', (file, bad) => {
    const text = src(file);
    // Comments may still mention 60px; strip them before asserting.
    const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const re of bad) expect(code).not.toMatch(re);
  });

  it('flag off: fallback stays 60px everywhere the variable is used', () => {
    for (const [file] of CASES) expect(src(file)).toMatch(/--app-header-h, ?60px/);
  });
});
