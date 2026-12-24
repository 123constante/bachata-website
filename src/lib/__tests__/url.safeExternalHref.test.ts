import { describe, expect, it } from 'vitest';
import { safeExternalHref } from '@/lib/url';
import { normalizeUrl } from '@/components/dj/djFormat';

describe('safeExternalHref: the scheme test is case-insensitive and needs the colon', () => {
  it.each([
    ['Https://dance.co.uk', 'https://dance.co.uk/'],
    ['HTTP://dance.co.uk/a', 'http://dance.co.uk/a'],
    ['httpdance.co.uk', 'https://httpdance.co.uk/'],
    ['dance.co.uk', 'https://dance.co.uk/'],
  ])('%s', (raw, href) => {
    expect(safeExternalHref(raw)).toBe(href);
  });
  it('still refuses a non-web scheme', () => {
    expect(safeExternalHref('javascript:alert(1)')).toBeUndefined();
  });
});

describe('normalizeUrl (teacher and DJ pages share it)', () => {
  it.each([
    ['Https://dance.co.uk', 'Https://dance.co.uk'],
    ['httpdance.co.uk', 'https://httpdance.co.uk'],
  ])('%s', (raw, href) => {
    expect(normalizeUrl(raw)).toBe(href);
  });
});
