// @vitest-environment node
// Text from a listing stays inside its own field in the embed widget and the ICS feed.
import { describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ row: {} as Record<string, unknown> }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: async (name: string, args: { p_offset?: number }) => ({
      data: name === 'get_public_events_list_v2' && !args?.p_offset ? [h.row] : [],
      error: null,
    }),
  },
}));

import { loader as embed } from './api.embed.calendar';
import { loader as ics } from './api.ics.calendar';

const row = (over: Record<string, unknown>) => ({
  category: 'social', city_name: 'London', city_slug: 'london-gb', city_timezone: 'Europe/London',
  cover_image_url: null, ends_at: null, event_id: 'e1', format: 'party', has_timed_session: true,
  name: 'Night', occurrence_date: '2026-06-13', occurrence_id: 'o1', starts_at: '2026-06-13T20:00:00Z',
  type: 'party', venue_address: null, venue_id: null, venue_name: null, ...over,
});

const get = (loader: (a: never) => Promise<Response>, path: string) =>
  loader({ request: new Request(`https://x.test${path}`) } as never).then((r) => r.text());

const coverStyle = async (cover: string) => {
  h.row = row({ cover_image_url: cover });
  const html = await get(embed, '/api/embed/calendar?layout=cards');
  // What the CSS reader sees: the attribute with its HTML entities decoded.
  return /style="([^"]*)"/.exec(html)![1].replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
};

describe('embed cover address', () => {
  it('cannot close the quoted url()', async () => {
    expect(await coverStyle("https://img.test/a');color:red;x:('b\\\n.jpg")).toBe(
      "background-image:url('https://img.test/a%27%29;color:red;x:%28%27b%5C%0A.jpg')",
    );
  });
  it('leaves an ordinary address as it was, encodings included', async () => {
    const u = 'https://img.test/a%20b.jpg?w=1&h=2';
    expect(await coverStyle(u)).toBe(`background-image:url('${u}')`);
  });
});

describe('ICS text', () => {
  it.each([['CR', '\r'], ['LF', '\n'], ['CRLF', '\r\n']])('a %s in a name is one escaped line break', async (_l, br) => {
    h.row = row({ name: `Night${br}X-EXTRA:1` });
    const feed = await get(ics, '/api/ics/calendar');
    expect(feed).toContain('SUMMARY:Night\\nX-EXTRA:1\r\n');
    expect(feed.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
  });
});
