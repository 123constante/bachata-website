import { describe, expect, it } from 'vitest';
import { pickHeroPhotos } from '@/pages/VenueEntity';
import { buildVenueJsonLd } from '@/lib/buildVenueJsonLd';

const ev = (poster_url: string | null, instance_start: string) => ({ poster_url, instance_start });

describe('pickHeroPhotos', () => {
  const table: Array<[string, string[], Parameters<typeof pickHeroPhotos>[1], string[]]> = [
    ['photos present, poster ignored', ['a.jpg'], [ev('p.jpg', '2026-12-01T20:00')], ['a.jpg']],
    ['no photos + poster -> poster', [], [ev('p.jpg', '2026-12-01T20:00')], ['p.jpg']],
    ['events without poster -> empty', [], [ev(null, '2026-12-01T20:00')], []],
    ['no events -> empty', [], [], []],
    ['undefined events -> empty', [], undefined, []],
    ['empty-string poster ignored', [], [ev('', '2026-12-01T20:00'), ev('  ', '2026-12-02T20:00')], []],
    ['empty poster skipped, next used', [], [ev('', '2026-12-01T20:00'), ev('q.jpg', '2026-12-05T20:00')], ['q.jpg']],
    ['earliest event wins', [], [ev('late.jpg', '2026-12-09T20:00'), ev('early.jpg', '2026-12-02T20:00')], ['early.jpg']],
  ];
  it.each(table)('%s', (_n, photos, events, want) => {
    expect(pickHeroPhotos(photos, events)).toEqual(want);
  });

  it('JSON-LD image stays null when only a poster exists (page passes real photos only)', () => {
    const photos: string[] = [];
    pickHeroPhotos(photos, [ev('p.jpg', '2026-12-01T20:00')]);
    const ld = buildVenueJsonLd({ name: 'V', description: null, image: photos.length > 0 ? photos : null,
      address: null, postcode: null, city_name: null, country: null, telephone: null, url: 'https://x/y', opening_hours: null } as never);
    expect(JSON.stringify(ld)).not.toContain('p.jpg');
  });
});
