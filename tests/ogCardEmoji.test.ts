import { describe, it, expect } from 'vitest';
import { stripCardEmoji } from '../app/lib/ogCardRender';

// Share cards draw text with Inter, which has no emoji: they came out as empty
// boxes. Every character here is a \u escape (mojibake rule).
describe('stripCardEmoji', () => {
  it.each([
    ['plain emoji', 'Bachata Night \u{1F483}\u{1F57A}', 'Bachata Night'],
    ['ZWJ family + skin tone', '\u{1F469}\u{1F3FD}\u200D\u{1F91D}\u200D\u{1F468}\u{1F3FB} Social', 'Social'],
    ['variation selector heart', 'Love \u2764\uFE0F Bachata', 'Love Bachata'],
    ['flag', '\u{1F1EC}\u{1F1E7} London', 'London'],
    ['tag-sequence flag', '\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F} England', 'England'],
    ['keycap keeps the digit', 'Room 1\uFE0F\u20E3', 'Room 1'],
    ['fire and sparkles mid-title', 'Hot\u{1F525}Summer \u2728 Party', 'HotSummer Party'],
  ])('%s', (_l, input, want) => expect(stripCardEmoji(input)).toBe(want));

  it.each([
    ['accents', 'Caf\u00E9 Bachata \u2013 Se\u00F1orita'],
    ['non-Latin', '\u0411\u0430\u0447\u0430\u0442\u0430 \u30D0\u30C1\u30E3\u30FC\u30BF \u0628\u0627\u062A\u0634\u0627\u062A\u0627'],
    ['digits and dates', 'Sat 14 Dec \u00B7 21:00'],
    ['symbols Inter draws', 'Club\u00AE \u00A9 2026 \u2122 \u2192'],
  ])('keeps %s unchanged', (_l, s) => expect(stripCardEmoji(s)).toBe(s));

  it('all emoji -> empty (callers fall back to the default title)', () => {
    expect(stripCardEmoji('\u{1F483}\u{1F483}')).toBe('');
  });
});
