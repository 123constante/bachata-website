import { describe, expect, it } from 'vitest';
import { removeBlocked, removePlan } from '../../p3/data/eventPage';
import { seriesRemoveCommand } from '../seriesCommands';
import type { EventWorkspace } from '../../events/eventModel';
import {
  OWNER_CANCEL_KEYS,
  OWNER_COMMAND_KINDS,
  OWNER_CREATE_KEYS,
  OWNER_OVERRIDE_KEYS,
  OWNER_UPSERT_KEYS,
  addDateCommand,
  cancelCommand,
  envelope,
  lifecycleCommand,
  setBackOnCommand,
  moveDateStep,
  overrideCommand,
  resetTimeCommand,
  setTimeCommand,
  skipDateCommand,
  uncancelCommand,
  unskipDateCommand,
  upsertCommand,
  type BasicsDraft,
  type OverridePatch,
} from '../seriesCommands';

// The server's owner allowlist, copied from the admin repo's
// supabase/migrations/20261108180000_p5_owner_allowlist_recurring_create_v1.sql
// (apply_aggregate_write_p5: v_owner_kinds, v_owner_upsert_keys,
// v_owner_override_keys, v_owner_cancel_keys), as redefined by the D7 body in
// 20261109130000_p5_owner_category_v1.sql (category joins the upsert and create
// key lists; the value set is party | class | workshop) and by the D8 body in
// 20261109180000_p5_owner_writes_time_price_instagram_v1.sql (default_passes and
// instagram_url join both lists). The Website cannot
// read that file in CI, so the literal is pinned here: when the server list
// changes, this spec and the mirror change together.
const SERVER_OWNER_KINDS = [
  'series.upsert', 'series.add_date', 'series.remove_date', 'occurrence.set_time',
  'series.set_lifecycle', 'series.set_back_on', 'occurrence.cancel', 'occurrence.set_override', 'series.skip_date',
  'series.unskip_date', 'series.set_recurrence', 'series.stop_repeating', 'series.end_run',
  // admin 20261212142419: series.remove
  'series.remove',
  'series.restart_from',
  // D39 (A1): apply_aggregate_write_p5 v_owner_kinds gains the move.
  'occurrence.move_date',
  // ER AD4 (20261204180000, on prod 2026-10-26): a one-off ends with a reason.
  'series.cancel_one_off',
  // P3 W3a: the group chat link (prod allowlist c_expected, read 2026-10-27).
  'series.set_group_chat',
  'series.resume_run',
];
const SERVER_UPSERT_KEYS = [
  'name', 'slug', 'default_venue_id', 'default_city_id',
  'default_start_date', 'default_level', 'default_ticket_url',
  'default_description', 'default_cover_image_url', 'default_music_styles', 'default_gallery',
  'default_video_urls', 'timezone', 'category', 'default_passes', 'instagram_url',
  // ER AD1 (20261129880000): How to pay, on prod's v_owner_upsert_keys (2026-10-24).
  'payment_methods',
  // Course booking 1/3 (read on prod 2026-12-27).
  'late_join',
];
// v_owner_create_keys is this list plus 'format' and the organiser key; the
// organiser key is the legacy name the architecture lint bans in src/, so the
// Website attaches it in selfServeApi.ts (createSeriesCommand, pinned in
// createModel.test.ts) and the mirror below stops at 'format'.
const SERVER_CREATE_KEYS_WITHOUT_ORGANISER = [...SERVER_UPSERT_KEYS, 'format'];
// W3b-2: title, gallery, passes (ER P4 A3); music_styles is an owner key on prod too, not sent yet (waits for admin A2 R4).
const SERVER_OVERRIDE_KEYS = ['venue_id', 'city_id', 'cancellation_reason_label', 'cover_image_url', 'ticket_url', 'description', 'title', 'gallery', 'passes'];
// 'extra' (course, admin 20270328100340): on prod's v_owner_cancel_keys, read 2026-12-27.
const SERVER_CANCEL_KEYS = ['cancelled', 'reason', 'extra'];

const base: BasicsDraft = {
  name: 'Tuesday Bachata Class',
  description: 'Friendly weekly class',
  venueId: 'venue-1',
  startTime: '19:00',
  durationMinutes: 150,
  ticketUrl: 'https://tickets.example/tue',
  coverImageUrl: '',
};

describe('the owner allowlist mirror', () => {
  it('matches the server constants exactly', () => {
    expect([...OWNER_COMMAND_KINDS].sort()).toEqual([...SERVER_OWNER_KINDS].sort());
    expect([...OWNER_UPSERT_KEYS].sort()).toEqual([...SERVER_UPSERT_KEYS].sort());
    expect([...OWNER_OVERRIDE_KEYS].sort()).toEqual([...SERVER_OVERRIDE_KEYS].sort());
    expect([...OWNER_CANCEL_KEYS].sort()).toEqual([...SERVER_CANCEL_KEYS].sort());
    expect([...OWNER_CREATE_KEYS].sort()).toEqual([...SERVER_CREATE_KEYS_WITHOUT_ORGANISER].sort());
  });

  it('never sends an admin-only override key (the handler accepts them, the owner gate refuses)', () => {
    for (const key of ['lifecycle', 'level', 'music_styles', 'promo_codes', 'featured', 'custom_local_start_time']) {
      expect(SERVER_OVERRIDE_KEYS).not.toContain(key);
    }
  });
});

describe('envelope', () => {
  it('carries target, version, a uuid idempotency key and the command', () => {
    const env = envelope('ser-1', 7, addDateCommand('2026-10-13'));
    expect(Object.keys(env).sort()).toEqual(['command', 'expected_version', 'idempotency_key', 'target_id']);
    expect(env.target_id).toBe('ser-1');
    expect(env.expected_version).toBe(7);
    expect(env.idempotency_key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(env.command).toEqual({ kind: 'series.add_date', payload: { date: '2026-10-13' } });
  });

  it('omits expected_version when the version is unknown', () => {
    expect('expected_version' in envelope('o-1', null, uncancelCommand())).toBe(false);
  });

  it('a fresh key per envelope (a retry of a NEW save must not replay an old one)', () => {
    expect(envelope('s', 1, lifecycleCommand('paused')).idempotency_key).not.toBe(envelope('s', 1, lifecycleCommand('paused')).idempotency_key);
  });
});

describe('upsertCommand', () => {
  it('wraps into a series.upsert command', () => {
    expect(upsertCommand({ name: 'X' })).toEqual({ kind: 'series.upsert', payload: { name: 'X' } });
  });
});

describe('date commands', () => {
  it('builds the exact payloads the owner gate checks', () => {
    expect(moveDateStep({ id: 'o-1', version: 3 }, '2026-10-27')).toEqual({ kind: 'occurrence.move_date', payload: { to_date: '2026-10-27' }, occurrence: { id: 'o-1', version: 3 } });
    expect(skipDateCommand('o-1')).toEqual({ kind: 'series.skip_date', payload: { occurrence_id: 'o-1' } });
    expect(unskipDateCommand('2026-10-20')).toEqual({ kind: 'series.unskip_date', payload: { date: '2026-10-20' } });
    expect(lifecycleCommand('archived')).toEqual({ kind: 'series.set_lifecycle', payload: { to: 'archived' } });
  });

  it('cancel names a reason; un-cancel sends only cancelled:false', () => {
    expect(cancelCommand('Venue closed')).toEqual({ kind: 'occurrence.cancel', payload: { cancelled: true, reason: 'Venue closed' } });
    expect(uncancelCommand()).toEqual({ kind: 'occurrence.cancel', payload: { cancelled: false } });
    for (const cmd of [cancelCommand('Other'), uncancelCommand()]) {
      expect(Object.keys(cmd.payload).filter((k) => !SERVER_CANCEL_KEYS.includes(k))).toEqual([]);
    }
  });

  it('set_time sends the typed wall-clock digits, never a converted instant', () => {
    expect(setTimeCommand('20:00', '22:30')).toEqual({ kind: 'occurrence.set_time', payload: { new_local_start: '20:00', new_local_end: '22:30' } });
    expect(setTimeCommand('20:00', '')).toEqual({ kind: 'occurrence.set_time', payload: { new_local_start: '20:00', new_local_end: null } });
    expect(resetTimeCommand()).toEqual({ kind: 'occurrence.set_time', payload: { reset: true } });
  });

  it('set_override keeps only owner keys, trims, and sends null for "back to the series"', () => {
    const patch = { ticket_url: ' https://t.example ', description: '', music_styles: ['Hijack'], lifecycle: 'cancelled' } as unknown as OverridePatch;
    const cmd = overrideCommand(patch);
    expect(cmd).toEqual({ kind: 'occurrence.set_override', payload: { ticket_url: 'https://t.example', description: null } });
    expect(Object.keys(cmd.payload).filter((k) => !SERVER_OVERRIDE_KEYS.includes(k))).toEqual([]);
    expect(overrideCommand({ venue_id: null })).toEqual({ kind: 'occurrence.set_override', payload: { venue_id: null } });
  });

  it('refuses to build an empty override (the server refuses {} for owners)', () => {
    expect(() => overrideCommand({})).toThrow();
    expect(() => overrideCommand({ music_styles: ['x'] } as unknown as OverridePatch)).toThrow();
  });
});

describe('series.remove (keep past dates)', () => {
  const T = '2026-10-25';
  const mk = (dates: Array<[string, string?]>, extra: { created_at?: string | null; hasMore?: boolean; status?: string; pausedOn?: string | null } = {}) => ({
    series: { created_at: extra.created_at ?? null, lifecycle_status: extra.status ?? 'live' },
    hasMore: extra.hasMore === true,
    pausedOn: extra.pausedOn ?? null,
    dates: dates.map(([d, s]) => ({ occurrence_date: d, lifecycle_status: s ?? 'scheduled' })),
  }) as unknown as EventWorkspace;

  it('builds {} or {today_session} only', () => {
    expect(seriesRemoveCommand(null)).toEqual({ kind: 'series.remove', payload: {} });
    expect(seriesRemoveCommand('ran')).toEqual({ kind: 'series.remove', payload: { today_session: 'ran' } });
  });

  const cases: Array<[string, EventWorkspace, 'ran' | 'not_running' | null, { stays: boolean; text: string | null; going: number; cmd: unknown }]> = [
    ['only coming dates', mk([['2026-11-01']]), null, { stays: false, text: null, going: 1, cmd: { kind: 'series.remove', payload: {} } }],
    ['one past date', mk([['2026-08-12'], ['2026-11-01']]), null, { stays: true, text: 'Wednesday 12 August', going: 1, cmd: { kind: 'series.remove', payload: {} } }],
    ['four past dates', mk([['2026-10-01'], ['2026-10-08'], ['2026-10-15'], ['2026-10-22']]), null, { stays: true, text: '4 dates, last Thursday 22 October', going: 0, cmd: { kind: 'series.remove', payload: {} } }],
    ['past date cancelled does not count', mk([['2026-08-12', 'cancelled']]), null, { stays: false, text: null, going: 0, cmd: { kind: 'series.remove', payload: {} } }],
    ['tonight unanswered', mk([[T]]), null, { stays: false, text: null, going: 0, cmd: null }],
    ['tonight ran', mk([[T]]), 'ran', { stays: true, text: 'Sunday 25 October', going: 0, cmd: { kind: 'series.remove', payload: { today_session: 'ran' } } }],
    ['tonight did not run', mk([[T]]), 'not_running', { stays: false, text: null, going: 0, cmd: { kind: 'series.remove', payload: { today_session: 'not_running' } } }],
    ['older dates not loaded', mk([['2026-10-01'], ['2026-10-08']], { hasMore: true }), null, { stays: true, text: 'last Thursday 8 October', going: 0, cmd: { kind: 'series.remove', payload: {} } }],
    ['date before the series was created', mk([['2026-08-12'], ['2026-10-01']], { created_at: '2026-09-01T10:00:00Z' }), null, { stays: true, text: 'Thursday 1 October', going: 0, cmd: { kind: 'series.remove', payload: {} } }],
    ['only dates before creation', mk([['2026-08-12']], { created_at: '2026-09-01T10:00:00Z' }), null, { stays: false, text: null, going: 0, cmd: { kind: 'series.remove', payload: {} } }],
    ['draft with past dates', mk([['2026-08-12']], { status: 'draft' }), null, { stays: false, text: null, going: 0, cmd: { kind: 'series.remove', payload: {} } }],
    ['pending_review with past dates', mk([['2026-08-12']], { status: 'pending_review' }), null, { stays: false, text: null, going: 0, cmd: { kind: 'series.remove', payload: {} } }],
    ['paused with past dates', mk([['2026-08-12']], { status: 'paused' }), null, { stays: true, text: 'Wednesday 12 August', going: 0, cmd: { kind: 'series.remove', payload: {} } }],
    ['paused, nights both sides of the pause day', mk([['2026-08-12'], ['2026-10-01'], ['2026-10-08']], { status: 'paused', pausedOn: '2026-10-01' }), null, { stays: true, text: 'Wednesday 12 August', going: 0, cmd: { kind: 'series.remove', payload: {} } }],
    ['paused, only nights after the pause day', mk([['2026-10-01'], ['2026-10-08']], { status: 'paused', pausedOn: '2026-10-01' }), null, { stays: false, text: null, going: 0, cmd: { kind: 'series.remove', payload: {} } }],
    ['paused with no pausedOn is unchanged', mk([['2026-10-01'], ['2026-10-08']], { status: 'paused' }), null, { stays: true, text: '2 dates, last Thursday 8 October', going: 0, cmd: { kind: 'series.remove', payload: {} } }],
    ['live ignores a stale pausedOn', mk([['2026-10-08']], { pausedOn: '2026-10-01' }), null, { stays: true, text: 'Thursday 8 October', going: 0, cmd: { kind: 'series.remove', payload: {} } }],
    ['paused since today, tonight ran still counts', mk([[T]], { status: 'paused', pausedOn: T }), 'ran', { stays: true, text: 'Sunday 25 October', going: 0, cmd: { kind: 'series.remove', payload: { today_session: 'ran' } } }],
  ];
  it.each(cases)('removePlan: %s', (_n, ws, answer, want) => {
    const p = removePlan(ws, T, answer);
    expect(p.stays).toBe(want.stays);
    expect(p.staysText).toBe(want.text);
    expect(p.going.length).toBe(want.going);
    expect(p.command).toEqual(want.cmd);
  });

  const blocked: Array<[string, string | null]> = [
    ['invalid_transition: series_has_sales tickets 2026-12-17', 'Tickets are sold for Thursday 17 December. Cancel that date first, then remove the event.'],
    ['invalid_transition: series_has_sales guest_list 2026-12-17', 'People are on the guest list for Thursday 17 December. Cancel that date first, then remove the event.'],
    ['invalid_transition: series_has_sales raffle 2026-12-17', 'There is a raffle on Thursday 17 December. You can remove the event after that date.'],
    ['invalid_transition: series_has_sales passes 2026-12-17', 'People hold passes for this event, so it cannot be removed here. Ask the Bachata Calendar team to remove it.'],
    ['permission_denied: this event is paused and has past nights; ending it needs an admin', 'This event has run before and is not live now, so only the Bachata Calendar team can remove it.'],
    ['something else broke', null],
    ['', null],
  ];
  it.each(blocked)('removeBlocked: %s', (msg, want) => {
    expect(removeBlocked(msg, T)).toBe(want);
  });

  it('lifecycleCommand carries back_on only on a pause that names it', () => {
    expect(lifecycleCommand('paused')).toEqual({ kind: 'series.set_lifecycle', payload: { to: 'paused' } });
    expect(lifecycleCommand('paused', {})).toEqual({ kind: 'series.set_lifecycle', payload: { to: 'paused' } });
    expect(lifecycleCommand('paused', { backOn: '2027-03-01' }).payload).toEqual({ to: 'paused', back_on: '2027-03-01' });
    expect(lifecycleCommand('paused', { backOn: null }).payload).toEqual({ to: 'paused', back_on: null });
    expect(lifecycleCommand('live', { backOn: '2027-03-01' }).payload).toEqual({ to: 'live' });
  });

  it('setBackOnCommand sends exactly {back_on}', () => {
    expect(setBackOnCommand('2027-03-01')).toEqual({ kind: 'series.set_back_on', payload: { back_on: '2027-03-01' } });
    expect(setBackOnCommand(null)).toEqual({ kind: 'series.set_back_on', payload: { back_on: null } });
  });
});

describe('acknowledge_people: on every command that changes a venue, beside the payload', () => {
  const sent = (kind: string, payload: unknown) => envelope('t', 1, { kind, payload } as never).command;
  it.each([
    ['the event', 'series.upsert', { name: 'x', default_venue_id: 'v2' }],
    ['the event, venue taken off', 'series.upsert', { name: 'x', default_venue_id: null }],
    ['one date', 'occurrence.set_override', { venue_id: 'v2', city_id: 'c' }],
    ['one date, back to usual', 'occurrence.set_override', { venue_id: null, city_id: null }],
    ['one date, everything back to usual', 'occurrence.set_override', null],
    ['save date', 'occurrence.save_date', { override: { venue_id: 'v2' } }],
    ['from this date on', 'series.apply_forward_from', {}],
  ])('%s', (_n, kind, payload) => expect(sent(kind, payload)).toEqual({ kind, payload, acknowledge_people: true }));
  it.each([
    ['series.upsert', { name: 'x', default_description: 'y' }],
    ['occurrence.set_override', { description: null }],
    ['occurrence.save_date', { override: null }],
    ['occurrence.save_date', { override: { title: 'x' } }],
    ['occurrence.move_date', { to_date: '2026-11-20' }],
    ['series.add_date', { date: '2026-11-20' }],
  ])('%s without a venue goes unchanged', (kind, payload) => expect(sent(kind, payload)).toEqual({ kind, payload }));
});
