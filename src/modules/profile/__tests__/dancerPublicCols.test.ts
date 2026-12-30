// Partner answers are private: a later migration revokes these columns from anon and
// authenticated, so no public query may name one or embed dancing_role_details(*).
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { DANCER_PUBLIC_COLS, mapDancerPublicProfile } from '@/modules/profile/dancerPublicProfile';

const FORBIDDEN = /looking_for_partner|partner_|dancing_role_details(![\w]+)?\(\s*\*/;

describe('public dancer queries', () => {
  it.each([
    ['DANCER_PUBLIC_COLS', () => DANCER_PUBLIC_COLS as string],
    // The dancers list and its server rows read get_dancers_directory_v1, which sends no partner answer: this is all they keep.
    ['dancers list', () => readFileSync('src/modules/dancers-directory/directoryData.ts', 'utf8')],
    ['server people rows', () => readFileSync('app/lib/peopleListRows.ts', 'utf8')],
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
