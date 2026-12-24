import { describe, expect, it } from 'vitest';
import { safeExternalHref } from '@/lib/url';
import { normalizeUrl } from '@/components/dj/djFormat';

describe('safeExternalHref: the scheme test is case-insensitive and needs the colon', () => {
  it.each([
    ['Https://dance.co.uk', 'https://dance.co.uk/'],
    ['HTTP://dance.co.uk/a', 'http://dance.co.uk/a'],
    ['httpdance.co.uk', 'https://httpdance.co.uk/'],
    ['dance.co.uk', 'https://dance.co.uk/'],
    ['dance.co.uk:8080/a', 'https://dance.co.uk:8080/a'],
  ])('%s', (raw, href) => {
    expect(safeExternalHref(raw)).toBe(href);
  });
  it.each(['httpx://example.com', 'ftp://example.com', 'http:example.com'])('refuses %s', (raw) => {
    expect(safeExternalHref(raw)).toBeUndefined();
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

describe('normalizeUrl refuses anything that is not a web link', () => {
  it.each(['javascript:alert(1)', 'JavaScript://%0aalert(1)', 'data:text/html,x', 'mailto:a@b.com', 'ftp://example.com', 'httpx://example.com'])('%s', (raw) => {
    expect(normalizeUrl(raw)).toBeNull();
  });
});
