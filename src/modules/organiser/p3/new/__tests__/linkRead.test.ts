// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
import type { VenueOption } from '@/modules/organiser/shared/publicVenues';
import { flyerCourse, forgetFlyerHandoff, keepFlyerHandoff, offerFlyerCourses } from '../useFlyerRead';
import { classifyLinkAnswer, linkToDraft } from '../linkRead';

const TODAY = '2027-01-05'; // a Tuesday
const REC = { mode: null, weekday: null, interval: null, session_count: null, custom_dates_iso: [] };
const parsed = (o: Record<string, unknown> = {}) => ({
  title: 'Bachata Friday Social', category: 'party', format: 'one_off', date_iso: '2027-01-15', start_time_hhmm: '20:00', end_time_hhmm: '01:00',
  venue_name: 'The Crypt', venue_id: null, description: 'A night of bachata.', flyer_url: 'https://x.example/a.jpg', ticket_url: null, organiser_names: ['Somebody Else'], level: null, recurrence: REC, ...o,
});
const NOTHING = Object.fromEntries(Object.keys(parsed()).map((k) => [k, null]));
const venue = (id: string, name: string) => ({ id, name, neighbourhood: null, city_name: 'London' }) as unknown as VenueOption;
const make = (o: Record<string, unknown> = {}, venues: VenueOption[] = []) => linkToDraft(parsed(o), venues, TODAY);

describe('what an answer means', () => {
  it.each([
    [200, { ok: true, parsed: {} }, 'read'],
    [200, { ok: false, error: 'invalid_event_link' }, 'notweb'],
    [200, { ok: false, error: 'event_link_too_long' }, 'notweb'],
    [200, { ok: false, error: 'monthly_budget' }, 'cap'],
    [429, { ok: false, error: 'daily_limit' }, 'cap'],
    [401, { ok: false, error: 'unauthenticated' }, 'signedout'],
    [401, null, 'signedout'],
    [403, { ok: false, error: 'not_allowed' }, 'bad'],
    [200, { ok: false, error: 'no_fields_extracted' }, 'bad'],
    [200, { ok: false, error: 'anthropic_429: rate limit' }, 'bad'],
    [500, null, 'bad'],
    [200, null, 'bad'],
    [200, { ok: true }, 'bad'],
  ])('%s %j is %s', (status, body, kind) => { expect(classifyLinkAnswer(status, body, true).kind).toBe(kind); });
  it('no answer: no signal when the phone says so, else it could not be read', () => {
    expect(classifyLinkAnswer(null, null, false).kind).toBe('offline');
    expect(classifyLinkAnswer(null, null, true).kind).toBe('bad');
  });
});

describe('the form a link fills', () => {
  it('one night: name, date, times, description; no price, no organiser, no picture', () => {
    const { draft, handoff } = make();
    expect(draft).toMatchObject({ kind: 'one_date', name: 'Bachata Friday Social', firstDate: '2027-01-15', description: 'A night of bachata.', prices: [], pay: [] });
    expect(draft.sessions).toHaveLength(1);
    expect(draft.sessions[0]).toMatchObject({ type: 'party', start: '20:00', end: '01:00' });
    expect(JSON.stringify(draft)).not.toContain('Somebody Else');
    expect(handoff.file).toBeUndefined();
    expect(handoff.venueSaid).toBe('The Crypt');
    expect(handoff.notes[0]).toEqual({ code: 'from_link', text: 'Add your price. Links do not give it.' });
  });

  it('every field empty: a blank form, and no line says flyer', () => {
    const { draft, handoff } = linkToDraft(NOTHING, [], TODAY);
    expect(draft).toMatchObject({ kind: 'one_date', name: '', firstDate: '', venue: null, description: '' });
    expect(handoff.notes.map((n) => n.text).join(' ')).not.toMatch(/flyer/i);
  });

  it.each([
    ['weekly', { format: 'recurring', recurrence: { ...REC, mode: 'weekly', weekday: 'FR' } }, { kind: 'weekly', firstDate: '2027-01-15', repeat: { interval: 1, weekdays: [5] } }],
    ['every 2 weeks', { format: 'recurring', recurrence: { ...REC, mode: 'weekly', weekday: 'FR', interval: 2 } }, { kind: 'weekly', repeat: { interval: 2, weekdays: [5] } }],
    ['weekly, only a weekday', { date_iso: null, format: 'recurring', recurrence: { ...REC, mode: 'weekly', weekday: 'FR' } }, { kind: 'weekly', firstDate: '2027-01-08' }],
    ['weekly, the date has passed', { date_iso: '2026-12-04', format: 'recurring' }, { kind: 'weekly', firstDate: '2027-01-08' }],
    ['a list of dates', { recurrence: { ...REC, mode: 'custom_dates', custom_dates_iso: ['2027-01-15', '2027-02-02', 'soon'] } }, { kind: 'other_dates', firstDate: '2027-01-15', extraDates: ['2027-02-02'] }],
    ['a date that is not one', { date_iso: '2027-02-31' }, { kind: 'one_date', firstDate: '' }],
    ['one night that has passed', { date_iso: '2026-01-02' }, { kind: 'one_date', firstDate: '' }],
  ])('%s', (_, over, want) => {
    const { draft, handoff } = make(over);
    expect(draft).toMatchObject(want);
    expect(handoff.notes.map((n) => n.text).join(' ')).not.toMatch(/flyer/i);
  });

  it('a start with no end is said, not dropped', () => {
    expect(make({ end_time_hhmm: null }).handoff.notes.map((n) => n.text)).toContain('The link says it starts at 20:00. Add the end time.');
  });

  it('the matched venue wins; a name fits only when one venue has it', () => {
    const list = [venue('v1', 'The Crypt'), venue('v2', 'The Crypt Bar')];
    expect(make({ venue_id: 'v2' }, list).draft.venue?.id).toBe('v2');
    expect(make({}, list).draft.venue).toBeNull();
    expect(make({}, [list[0]]).draft.venue?.id).toBe('v1');
  });

  it('a long description with tags is plain and fits', () => {
    const { draft } = make({ description: `<b>Hi</b>${'x'.repeat(900)}` });
    expect(draft.description).toHaveLength(500);
    expect(draft.description).not.toContain('<');
  });

  it('a course opens the course screens, with its classes when the count is one they take', () => {
    offerFlyerCourses(true);
    try {
      const course = (session_count: number) => {
        keepFlyerHandoff(make({ format: 'course', recurrence: { ...REC, mode: 'course', weekday: 'FR', session_count } }).handoff);
        return flyerCourse()!;
      };
      expect(course(6)).toMatchObject({ course: { name: 'Bachata Friday Social', pattern: 'week', first: '2027-01-15', count: 6, start: '20:00', end: '01:00', price: '' }, notes: {} });
      expect(course(40).course.count).toBe(8);
    } finally { offerFlyerCourses(false); forgetFlyerHandoff(); }
  });
});
