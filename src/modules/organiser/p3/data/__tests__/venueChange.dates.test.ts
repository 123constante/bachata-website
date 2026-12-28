import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorkspaceDate } from '../../../shared/seriesModel';

/* "Move those dates too" counts the dates exactly as organiser_venue_change_check_v1 does, or it refuses to save for ever. */
const own = vi.hoisted(() => ({ venue: {} as Record<string, string | null> }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(), auth: {}, from: vi.fn() } }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({
  ...(await orig<object>()), fetchDateDetailBatched: async (id: string) => ({ venueOverride: id in own.venue ? own.venue[id] : 'other' }),
}));
import { readOwnVenueDates } from '../venueChange';

const date = (id: string, day: string, start: string | null, over: Partial<WorkspaceDate> = {}) => ({
  id, occurrence_date: day, version: 5, lifecycle_status: 'scheduled', override_keys: ['venue_id'], materialised_start_utc: start, ...over,
}) as WorkspaceDate;
const ids = async (dates: WorkspaceDate[], shown: number) => (await readOwnVenueDates({ dates }, shown, 'new')).map((d) => d.id);

beforeEach(() => {
  own.venue = {};
  // British Summer Time: 18:45 UTC is 19:45 on the London clock.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-07-15T18:45:00Z'));
});
afterEach(() => { vi.useRealTimers(); });

describe('readOwnVenueDates counts as the server does', () => {
  it('a date that started earlier today is not one of them; one later today is', async () => {
    const dates = [date('started', '2026-07-15', '2026-07-15 19:30:00+00'), date('later', '2026-07-15', '2026-07-15T20:00:00+00:00'), date('next', '2026-07-22', '2026-07-22 19:30:00+00')];
    expect(await ids(dates, 2)).toEqual(['later', 'next']);
  });
  it('a start at this very second has started', async () => {
    expect(await ids([date('now', '2026-07-15', '2026-07-15 19:45:00+00')], 0)).toEqual([]);
  });
  it('no start time: today still counts, yesterday does not', async () => {
    expect(await ids([date('today', '2026-07-15', null), date('gone', '2026-07-14', null)], 1)).toEqual(['today']);
  });
  it('a date already at the new venue is not one of them; an own "no venue" is', async () => {
    own.venue = { there: 'new', none: null };
    const dates = [date('there', '2026-07-22', '2026-07-22 19:30:00+00'), date('none', '2026-07-29', null), date('else', '2026-08-05', null)];
    expect(await ids(dates, 2)).toEqual(['none', 'else']);
  });
  it('cancelled, and without an own venue: not counted', async () => {
    expect(await ids([date('off', '2026-07-22', null, { lifecycle_status: 'cancelled' }), date('usual', '2026-07-22', null, { override_keys: ['title'] })], 0)).toEqual([]);
  });
  it('another number than the sheet showed: refused, more and fewer', async () => {
    const two = [date('a', '2026-07-22', null), date('b', '2026-07-29', null)];
    await expect(ids(two, 1)).rejects.toThrow('own_venue_dates_differ');
    await expect(ids(two, 3)).rejects.toThrow('own_venue_dates_differ');
  });
});
