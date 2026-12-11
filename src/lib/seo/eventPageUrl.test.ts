import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

vi.mock('@/lib/featureFlags', () => ({ flags: { eventSubdomainLinks: false } }));

import { eventPageUrl, EVENT_SUBDOMAIN_RESERVED_LABELS } from '@/lib/seo/eventHref';
import { eventSubdomainOrigin } from '../../../app/lib/eventSubdomain';

const ORIGIN = 'https://www.bachatacalendar.co.uk';
const UUID = '3f2b8c1e-1111-4222-8333-444455556666';

describe('eventPageUrl', () => {
  it.each([
    ['subdomain label -> bare origin', { subdomainLabel: 'salsaxl', slug: 'salsaxl' }, 'https://salsaxl.bachatacalendar.co.uk'],
    ['no label -> /event/slug (byte-identical to the old template)', { slug: 'salsaxl' }, `${ORIGIN}/event/salsaxl`],
    ['null slug -> uuid', { slug: null, id: UUID }, `${ORIGIN}/event/${UUID}`],
    ['reserved label ignored', { subdomainLabel: 'www', slug: 'x' }, `${ORIGIN}/event/x`],
    ['malformed label ignored', { subdomainLabel: 'a-b', slug: 'x' }, `${ORIGIN}/event/x`],
    ['festival prefix kept', { slug: 'fest', prefix: 'festival' as const }, `${ORIGIN}/festival/fest`],
    ['festival on subdomain -> bare origin', { subdomainLabel: 'fest', slug: 'fest', prefix: 'festival' as const }, 'https://fest.bachatacalendar.co.uk'],
  ])('%s', (_n, input, want) => {
    expect(eventPageUrl({ origin: ORIGIN, ...input })).toBe(want);
  });

  it('matches the loader canonical string for every clean label', () => {
    for (const l of ['salsaxl', 'bachata2', 'abc123']) {
      expect(eventPageUrl({ origin: ORIGIN, subdomainLabel: l, slug: l })).toBe(eventSubdomainOrigin(l));
    }
    expect(EVENT_SUBDOMAIN_RESERVED_LABELS.length).toBeGreaterThan(0);
  });

  it('BentoPage + FestivalDetail build node url / offers url / breadcrumb from it', () => {
    const bento = readFileSync('src/modules/event-page/bento/BentoPage.tsx', 'utf8');
    const fest = readFileSync('src/pages/FestivalDetail.tsx', 'utf8');
    expect(bento).not.toMatch(/\$\{SITE_ORIGIN\}\/event\//);
    expect(bento).toMatch(/url: pageUrl,/);
    expect(bento).toMatch(/canonicalUrl=\{pageUrl\}/);
    expect(fest).not.toMatch(/\$\{SITE_ORIGIN\}\$\{pathname/);
    expect(fest.match(/eventPageUrl\(\{/g)?.length).toBe(2);
  });
});
