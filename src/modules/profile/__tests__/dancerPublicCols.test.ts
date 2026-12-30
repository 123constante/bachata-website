// Partner answers are private: a later migration revokes these columns from anon and
// authenticated, so no public query may name one or embed dancing_role_details(*).
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { DANCER_PUBLIC_COLS, mapDancerPublicProfile } from '@/modules/profile/dancerPublicProfile';

const listSelect = (file: string): string => {
  const selects = readFileSync(file, 'utf8').match(/\.select\(\s*(['"`])[^'"`]*dancing_role_details[^'"`]*\1/g);
  expect(selects, file).toHaveLength(1);
  return selects![0];
};

const FORBIDDEN = /looking_for_partner|partner_|dancing_role_details(![\w]+)?\(\s*\*/;

describe('public dancer queries', () => {
  it.each([
    ['DANCER_PUBLIC_COLS', () => DANCER_PUBLIC_COLS as string],
    ['dancers list', () => listSelect('src/pages/Dancers.tsx')],
    ['server people rows', () => listSelect('app/lib/peopleListRows.ts')],
  ])('%s names no partner column', (_name, read) => {
    expect(read()).not.toMatch(FORBIDDEN);
  });

  it('a row shaped by DANCER_PUBLIC_COLS maps to no partner answer, and keeps every named field', () => {
    const view = mapDancerPublicProfile({
      id: 'd1',
      dance_role: 'Follower',
      dancing_role_details: {
        dance_started_year: 2015,
        favorite_styles: ['Sensual'],
        achievements: ['Cup'],
        achievements_dated: [{ text: 'Cup', year: 2022 }],
        favorite_songs: ['Obsesion'],
      },
    } as never);
    expect(view).toMatchObject({
      lookingForPartner: false,
      partnerSearchRole: null,
      partnerSearchLevel: [],
      partnerPracticeGoals: [],
      partnerDetailsText: '',
      partnerYearsMin: null,
      partnerYearsMax: null,
      partnerRole: 'Follower',
      favoriteStyles: ['Sensual'],
      achievementLines: ['Cup (2022)'],
      favoriteSongs: ['Obsesion'],
    });
    expect(view.yearsDancing).not.toBeNull();
  });
});
