// @vitest-environment jsdom
// B27 + B31: what leaves the page names the night on screen.
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: () => Promise.resolve({}) } }));

import { shareEvent } from '../eventActions';
import { buildIcs, type CalendarEventInput } from '../ics';

const input = (occurrenceId: string | null): CalendarEventInput => ({
  eventId: 'ev-1', occurrenceId, title: 'Party', startIso: null, endIso: null, timezone: null,
  description: null, locationName: null, locationAddress: null, pageUrl: 'https://x.test/event/p',
});
const uid = (occ: string | null) => /UID:(.*)/.exec(buildIcs(input(occ)).replace(/\r\n /g, ''))?.[1].trim();

describe('the night on screen', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('B27: two dates of one party are two calendar entries', () => {
    expect(uid('n1')).not.toBe(uid('n2'));
    expect(uid(null)).toBe('ev-1@bachatacalendar.co.uk');
  });

  it('B31: the shared link carries the night, replacing a stale one', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { share });
    window.history.replaceState(null, '', '/event/p?occurrenceId=old');
    await shareEvent({ eventId: 'ev-1', title: 'Party', subtitle: null, night: 'n2', source: 't' });
    expect(new URL(share.mock.calls[0][0].url).searchParams.get('occurrenceId')).toBe('n2');
  });

  it.each([
    ['none wanted (a paused series)', '', null],
    ['not known yet', null, 'old'],
    ['not passed', undefined, 'old'],
  ])('the shared link when the night is %s', async (_n, night, want) => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { share });
    window.history.replaceState(null, '', '/event/p?occurrenceId=old&code=X');
    await shareEvent({ eventId: 'ev-1', title: 'Party', subtitle: null, night, source: 't' });
    const url = new URL(share.mock.calls[0][0].url);
    expect(url.searchParams.get('occurrenceId')).toBe(want);
    expect(url.searchParams.get('code')).toBe('X');
  });
});
