import { describe, expect, it } from 'vitest';
import { festivalBadgeParts, festivalCountdownText } from '@/lib/festivalCountdown';

const at = (iso: string) => new Date(iso);

describe('festivalCountdownText', () => {
  const now = at('2026-10-15T12:00:00Z');
  it.each([
    ['2026-10-15', 'Today'],
    ['2026-10-16', 'Tomorrow'],
    ['2026-10-22', '7 days to go'],
    ['2027-05-03', '200 days to go'],
    ['2026-10-14', 'On now'],
    ['2026-10-10', 'On now'],
    [null, 'Date to be announced'],
    ['not a date', 'Date to be announced'],
  ])('%s -> %s', (raw, text) => {
    expect(festivalCountdownText(raw, now)).toBe(text);
  });
  it('rolls over at London midnight, not UTC', () => {
    // 23:30 UTC on 14 Oct (BST) is 00:30 London on 15 Oct
    expect(festivalCountdownText('2026-10-15', at('2026-10-14T23:30:00Z'))).toBe('Today');
    expect(festivalCountdownText('2026-10-15', at('2026-10-14T22:30:00Z'))).toBe('Tomorrow');
  });
  it('reads a timestamp on the London calendar', () => {
    expect(festivalCountdownText('2026-10-15T23:30:00Z', now)).toBe('Tomorrow');
  });
});

describe('festivalBadgeParts', () => {
  it('day and CAPS month', () => expect(festivalBadgeParts('2026-10-05')).toEqual({ day: '5', month: 'OCT' }));
  it('no date', () => expect(festivalBadgeParts(null)).toEqual({ day: '--', month: 'TBA' }));
});
