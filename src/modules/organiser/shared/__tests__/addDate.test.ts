import { describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn() } }));

import { addDateButton, addDateProblem, addDateRequest } from '../addDate';
import { parseWorkspace, type SeriesWorkspace } from '../seriesModel';

const ID = '11111111-2222-4333-8444-555555555555';
const ws = (over: Partial<SeriesWorkspace['series']> = {}, extra: Partial<SeriesWorkspace> = {}): SeriesWorkspace => ({
  series: {
    id: 's1', name: 'N', slug: null, format: 'recurring', festival_id: null, category: null, lifecycle_status: 'live', version: 3,
    default_venue_id: null, default_ticket_url: null, default_description: null, default_cover_image_url: null, default_start_date: null,
    instagram_url: null, passes: null, created_at: null, recurrence_rule: { freq: 'weekly' }, removed_dates: [], ...over,
  },
  hasSessions: false, dates: [], ...extra,
});

describe('addDateButton', () => {
  const FIN = 'This event has finished, so its dates can’t change here. Ask the Bachata Calendar team.';
  const rows: Array<[string, SeriesWorkspace, unknown]> = [
    ['live repeating', ws(), { show: true, blocked: null }],
    ['no rule (one-off)', ws({ recurrence_rule: null }), { show: false }],
    ['festival format', ws({ format: 'festival' }), { show: false }],
    ['course format', ws({ format: 'course' }), { show: false }],
    ['festival_id set', ws({ festival_id: 'f1' }), { show: false }],
    ['draft', ws({ lifecycle_status: 'draft' }), { show: false }],
    ['pending_review', ws({ lifecycle_status: 'pending_review' }), { show: false }],
    ['removed', ws({ lifecycle_status: 'removed' }), { show: false }],
    ['ended, no rule, several dates', ws({ lifecycle_status: 'ended', recurrence_rule: null }, { dates: [{}, {}] as never }), { show: true, blocked: FIN }],
    ['ended, no rule, one date', ws({ lifecycle_status: 'ended', recurrence_rule: null }, { dates: [{}] as never }), { show: false }],
    ['ended festival, several dates', ws({ lifecycle_status: 'ended', recurrence_rule: null, format: 'festival' }, { dates: [{}, {}] as never }), { show: false }],
    ['ended with festival_id', ws({ lifecycle_status: 'ended', recurrence_rule: null, festival_id: 'f' }, { dates: [{}, {}] as never }), { show: false }],
    ['ended with rule', ws({ lifecycle_status: 'ended' }), { show: true, blocked: FIN }],
    ['archived', ws({ lifecycle_status: 'archived' }), { show: true, blocked: FIN }],
    ['paused', ws({ lifecycle_status: 'paused' }), { show: true, blocked: 'Make the event live again to add a date.' }],
    ['cap reached', ws({}, { extra_coming: 10, extra_cap: 10 }), { show: true, blocked: 'You have 10 extra dates coming up. Remove one or wait until one has passed.' }],
    ['under cap', ws({}, { extra_coming: 9, extra_cap: 10 }), { show: true, blocked: null }],
    ['cap unknown', ws(), { show: true, blocked: null }],
  ];
  it.each(rows)('%s', (_n, w, want) => expect(addDateButton(w, '2026-12-13')).toEqual(want));
});

describe('addDateRequest', () => {
  it('no changes: bare add_date, no version when null', () => {
    const r = addDateRequest({ seriesId: 's1', date: '2027-01-01', version: null, key: 'k' });
    expect(r).toEqual({
      p_envelope: { command: { kind: 'series.add_date', payload: { date: '2027-01-01' } }, target_id: 's1', idempotency_key: 'k' },
      p_date_commands: [],
    });
    expect(r.p_envelope).not.toHaveProperty('expected_version');
  });
  it('with sessions and override', () => {
    const passes = [{ id: ID, name: 'Door', price: 10 }];
    const r = addDateRequest({ seriesId: 's1', date: '2027-01-01', version: 4, key: 'k', sessions: [{ series_item_id: 'i1', start_time: '20:00' }], override: { venue_id: 'v', passes } });
    expect(r.p_envelope.expected_version).toBe(4);
    expect(r.p_date_commands).toEqual([
      { kind: 'occurrence.set_programme', payload: { sessions: [{ series_item_id: 'i1', start_time: '20:00' }] } },
      { kind: 'occurrence.set_override', payload: { venue_id: 'v', passes } },
    ]);
  });
  it('empty override is skipped', () => {
    expect(addDateRequest({ seriesId: 's', date: '2027-01-01', version: 1, key: 'k', override: {} }).p_date_commands).toEqual([]);
  });
});

describe('addDateProblem', () => {
  const rows: Array<[string, unknown, object]> = [
    ['scheduled', { message: `date_taken: ${ID} scheduled` }, { line: 'Friday 1 January already has a date.', action: 'open', occurrenceId: ID }],
    ['cancelled', { message: `date_taken: ${ID} cancelled` }, { line: 'Friday 1 January is cancelled.', action: 'bring_back', occurrenceId: ID }],
    ['past', { message: 'past_date' }, { line: 'That day has passed. Pick today or later.', action: 'add' }],
    ['past, real server text', { message: 'permission_denied: series.add_date on a past date is admin-only' }, { line: 'That day has passed. Pick today or later.', action: 'add' }],
    ['total cap', { message: 'permission_denied: date_cap: this series already has 30 upcoming dates (cap 30). Remove one.' }, { line: 'Not added. You already have 30 dates coming up. Your changes are kept.', action: 'add' }],
    ['no times', { message: 'no_sessions_for_time_override: date has none' }, { line: 'Not added. This date has no set times to change. Your changes are kept.', action: 'add' }],
    ['ended series', { message: 'permission_denied: series.add_date on an ended series is admin-only' }, { line: 'This event has finished, so its dates can’t change here. Ask the Bachata Calendar team.', action: 'add' }],
    ['cap', { message: 'P0001: date_cap_extra' }, { line: 'Not added. You already have 10 extra dates coming up. Your changes are kept.', action: 'add' }],
    ['far', { message: 'date_too_far' }, { line: 'Not added. Pick a day within the next 12 months. Your changes are kept.', action: 'add' }],
    ['conflict', { message: 'version_conflict' }, { line: 'Not added. Someone else just changed this event. Your changes are kept. Check them, then tap Add again.', action: 'add' }],
    ['jwt', { message: 'JWT expired' }, { line: 'Not added. You were signed out. Your changes are kept.', action: 'sign_in' }],
    ['401', { message: 'x', status: 401 }, { line: 'Not added. You were signed out. Your changes are kept.', action: 'sign_in' }],
    ['network', new TypeError('Failed to fetch'), { line: 'Not added. No signal. Your changes are kept.', action: 'retry' }],
    ['other', { message: 'boom' }, { line: 'Not added. Something went wrong. Your changes are kept.', action: 'retry' }],
  ];
  it.each(rows)('%s', (_n, err, want) => expect(addDateProblem(err, '2027-01-01')).toEqual(want));
  it('names the cancelled day', () => {
    expect(addDateProblem({ message: `date_taken: ${ID} cancelled` }, '2026-12-18').line).toBe('Friday 18 December is cancelled.');
  });
});

describe('parseWorkspace new keys', () => {
  it('old shape leaves them undefined', () => {
    const w = parseWorkspace({ series: { series: { id: 's' } }, occurrences: [{ id: 'o', occurrence_date: '2027-01-01' }] });
    expect(w.extra_coming).toBeUndefined();
    expect(w.dates[0].removable).toBeUndefined();
    expect(w.dates[0].added_by_hand).toBeUndefined();
  });
  it('reads them when present', () => {
    const w = parseWorkspace({
      extra_coming: 2, extra_cap: 10, series: { series: { id: 's' } },
      occurrences: [{ id: 'o', occurrence_date: '2027-01-01', added_by_hand: true, removable: false, tickets_sold: 3, going: 4, guest_list: 5 }],
    });
    expect([w.extra_coming, w.extra_cap]).toEqual([2, 10]);
    expect(w.dates[0]).toMatchObject({ added_by_hand: true, removable: false, tickets_sold: 3, going: 4, guest_list: 5 });
  });
});

describe('addDateProblem programme refusals', () => {
  const LINE = 'Not added. These session changes can\u2019t be saved. Tap Back to the usual times, then Add. Your changes are kept.';
  it.each([
    'invalid_payload: programme_incomplete: 1 session(s) of this date are missing from sessions; send every session the reader returned',
    'invalid_payload: a programme id is not on this date',
    'invalid_payload: a date holds at most 12 sessions',
    'invalid_payload: session 3 has no start',
    'permission_denied: programme',
    'invalid_payload: the programme of this date would span more than 20 hours',
    'permission_denied: session 3 carries a key that is not yours',
    'permission_denied: session 3 type is admin-only',
    'date_time_session_has_people: a session with people cannot move',
    'people_remove names a person who is not on the session',
  ])('%s', (m) => {
    expect(addDateProblem({ message: m }, '2026-12-20')).toEqual({ line: LINE, action: 'add' });
  });
});
