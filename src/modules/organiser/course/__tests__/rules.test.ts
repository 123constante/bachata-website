// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

import { PERSON_SCOPED_LOCAL_KEYS, clearPersonScopedStorage, clearPreviousPersonStorage } from '@/lib/personScopedStorage';
import { isTaskReturnTo } from '@/lib/auth-otp-routing';
import { postLoginDecision } from '@/lib/profileCompletion';
import type { VenueOption } from '../../shared/publicVenues';
import { BLANK, type Answers } from '../answers';
import { nearVenue } from '../CoursePage';
import { qrLink, shrinkAndKeep } from '../photo';
import { COURSE_DRAFT_KEY, COURSE_PHOTO_DB, loadDraft, readDraft, saveDraft } from '../phoneDraft';
import { flyerResult, linkResult, refusalOf, safeLink } from '../reads';
import { fillEmpty, isEmpty, isPast, newDraft, step, type CourseDraft, type View } from '../step';
import { WHY, gaps } from '../screens';

const TODAY = '2027-01-04'; // a Monday
const at = (patch: Partial<CourseDraft> = {}, a: Partial<Answers> = {}): View => ({ d: { ...newDraft(), ...patch, a: { ...BLANK, ...a } }, sheet: '', one: '' });
const FULL: Partial<Answers> = { name: 'Bachata for Beginners', days: [1], t1s: '19:30', t1e: '20:30', n: 6, start: '2099-01-13', venue: 'Example Hall', amt: '60', pay: ['Cash'], photo: true };
const venue = (id: string, name: string, postcode = ''): VenueOption => ({ id, name, postcode, address: '', city_name: 'London', neighbourhood: '' }) as VenueOption;
const HALL = venue('v1', 'Example Hall', 'E1 6AN');

const FLYER = {
  kind: 'course', event_count_on_flyer: 1, title: 'Bachata for Beginners', organiser_text: null, start_time: '19:30', end_time: null, ends_after_midnight: false,
  dates: [{ date_start: '2027-01-12', date_end: null, year_printed: true, weekday_printed: 'Tuesday', recurrence_text: 'every week' }],
  venue_name: 'Example Hall', venue_address: null, sessions: [], price: { amount_pence: 6000, currency: 'GBP' }, ticket_url_visible: 'https://example.com/printed', doubtful_fields: [], notes: null, class_count: null,
};
const flyer = (patch: object = {}, venues = [HALL]) => flyerResult({ status: 200, body: { ok: true, read: { ...FLYER, ...patch } } }, venues, TODAY);
const dates = (...keys: string[]) => keys.map((k) => ({ ...FLYER.dates[0], date_start: k, weekday_printed: null, recurrence_text: null }));

describe('end before start (P1006)', () => {
  const BAD = 'Ends before it starts. Check the end time.';
  it.each([
    [{}, ''],
    [{ t1s: '22:00', t1e: '00:30' }, ''],
    [{ t1s: '20:00', t1e: '19:00' }, BAD],
    [{ t1s: '20:00', t1e: '20:00' }, BAD],
    [{ own: true, days2: [3], t2s: '20:00', t2e: '19:00' }, BAD],
  ])('%o', (patch, why) => {
    const a = { ...BLANK, ...FULL, ...patch } as Answers;
    expect(WHY.first(a)).toBe(why);
    expect(gaps(a).some((l) => l.k === 'first')).toBe(!!why);
  });
});

describe('the read answers', () => {
  it.each([
    [429, { reason: 'daily_limit', limit: 'good_reads' }, 'limit'], [429, { reason: 'daily_limit', limit: 'tries' }, 'limit'],
    [429, { error: 'daily_limit', limit: 'connection' }, 'limit'], [429, { reason: 'attempts_limit' }, 'limit'],
    [429, { reason: 'busy' }, 'err'], [429, { error: 'busy' }, 'err'],
    [503, { reason: 'pot_empty' }, 'refused'], [503, { reason: 'switched_off' }, 'refused'], [403, { reason: 'not_organiser' }, 'refused'],
    [403, { error: 'not_allowed' }, 'refused'], [403, { reason: 'email_not_verified' }, 'refused'], [200, { ok: false, error: 'link_only' }, 'refused'],
    [200, { ok: false, error: 'monthly_budget' }, 'refused'], [200, { ok: false, error: 'invalid_event_link' }, 'refused'],
    [200, { ok: false, error: 'no_fields_extracted' }, 'nothing'], [400, { reason: 'bad_image' }, 'blurry'], [502, { reason: 'read_failed' }, 'blurry'],
    [401, { reason: 'unauthorised' }, 'signin'], [401, null, 'signin'], [500, null, 'err'], [null, null, 'err'],
    [200, { ok: false, error: 'anthropic_529: busy' }, 'err'], [200, { ok: false, error: 'toString' }, 'err'], [200, { ok: true }, null],
  ])('%s %j is %s', (status, body, want) => expect(refusalOf({ status, body })).toBe(want));

  it('fills what is printed, and never the printed web address: the link is only in the QR code', () => {
    const r = flyer();
    expect(r).toMatchObject({ kind: 'found', oldDates: false, fill: { name: 'Bachata for Beginners', days: [1], start: '2027-01-12', t1s: '19:30', venue: 'Example Hall', venueId: 'v1', amt: '60' } });
    expect((r as { fill: object }).fill).not.toHaveProperty('link');
    expect((r as { fill: object }).fill).not.toHaveProperty('t1e');
  });
  it.each([
    ['a date that is over', dates('2026-11-03'), true, { days: [1] }, ['start', 'n']],
    ['a course that has begun', dates('2026-12-29', '2027-01-05', '2027-01-12'), true, { days: [1] }, ['start', 'n', 'picked']],
    ['three weeks in a row', dates('2027-01-05', '2027-01-12', '2027-01-19'), false, { often: 'Every week', n: 3, start: '2027-01-05', days: [1] }, ['picked']],
    ['every four weeks', dates('2027-01-05', '2027-02-02'), false, { often: 'Every 4 weeks', n: 2 }, []],
    ['no pattern', dates('2027-01-05', '2027-01-07'), false, { often: 'Dates I pick', picked: ['2027-01-05', '2027-01-07'] }, ['n', 'start']],
    ['no dates at all', [], false, {}, ['start', 'days']],
  ])('%s', (_n, list, oldDates, fill, none) => {
    const r = flyer({ dates: list }) as { fill: object; oldDates: boolean };
    expect(r.oldDates).toBe(oldDates);
    expect(r.fill).toMatchObject(fill);
    none.forEach((k) => expect(r.fill).not.toHaveProperty(k));
  });
  it.each([
    [{ kind: 'one_off' }, 'notcourse'], [{ kind: 'festival' }, 'notcourse'], [{ kind: 'not_enough' }, 'blurry'],
    [{ title: null, dates: [], start_time: null, venue_name: null, price: null }, 'blurry'],
  ])('%j stops, with anything found kept', (patch, stop) => {
    const r = flyer(patch);
    expect(r).toMatchObject({ kind: 'stopped', stop });
    if ((patch as { title?: null }).title !== null) expect(r).toMatchObject({ fill: { name: 'Bachata for Beginners' } });
  });
  it('a venue that is not on the list is kept as typed words, never picked', () => {
    expect(flyer({}, [])).toMatchObject({ fill: { vname: 'Example Hall' } });
    expect((flyer({}, []) as { fill: object }).fill).not.toHaveProperty('venue');
  });
  it('a link gives its own address to book, its count and words, and no amount', () => {
    const parsed = { title: 'Course', format: 'course', date_iso: '2027-01-12', start_time_hhmm: '19:30', venue_id: 'v1', description: '<b>Bring</b> shoes', recurrence: { mode: 'weekly', weekday: 'TU', session_count: 6 } };
    const r = linkResult({ status: 200, body: { ok: true, parsed } }, 'https://example.com/your-course', [HALL], TODAY) as { kind: string; fill: Answers };
    expect(r).toMatchObject({ kind: 'found', fill: { n: 6, start: '2027-01-12', link: 'https://example.com/your-course', venueId: 'v1', pay: ['Booking link'] } });
    expect(r.fill.desc).toContain('Bring');
    expect(r.fill).not.toHaveProperty('amt');
  });
  it('a course that has begun still gives the count its page says, with no old start date', () => {
    const parsed = { title: 'Course', format: 'course', date_iso: '2026-01-06', recurrence: { mode: 'weekly', weekday: 'TU', session_count: 6 } };
    const r = linkResult({ status: 200, body: { ok: true, parsed } }, 'https://example.com/your-course', [HALL], TODAY) as { fill: Answers; oldDates: boolean };
    expect(r).toMatchObject({ oldDates: true, fill: { n: 6 } });
    expect(r.fill).not.toHaveProperty('start');
  });
  it.each([[6, 6], [1, undefined], [40, undefined], [null, undefined]])('a flyer saying %s classes', (said, want) => {
    expect((flyer({ class_count: said }) as { fill: Answers }).fill.n).toBe(want);
  });
});

describe('the QR link', () => {
  it.each([
    ['https://example.com/book', 'https://example.com/book'], ['https://example.com?a=1', 'https://example.com/?a=1'],
    ['http://example.com/book', ''], ['javascript:alert(1)', ''], ['data:text/html,x', ''], ['https://me:pw@example.com/x', ''],
    ['https://127.0.0.1/x', ''], ['https://localhost/x', ''], ['https://example.com:8443/x', ''], ['BEGIN:VCARD', ''], ['', ''], [`https://example.com/${'a'.repeat(300)}`, ''],
  ])('%s', (raw, want) => expect(safeLink(raw)).toBe(want));
  it('a reader that breaks gives no link', async () => {
    expect(await qrLink(new Blob(), () => Promise.reject(new Error('x')))).toBe('');
    expect(await qrLink(new Blob(), async () => 'https://example.com/a')).toBe('https://example.com/a');
  });
});

describe('steps', () => {
  it('a late read fills only empty answers, and the days and dates go together', () => {
    const got = step(at({ s: 'read', from: 'flyer' }, { name: 'My name', days: [3], venue: 'Mine' }), 'found', { fill: { ...FULL, venueId: 'v1' }, oldDates: false }).d;
    expect(got.a).toMatchObject({ name: 'My name', days: [3], n: 0, start: '', venue: 'Mine', venueId: '', amt: '60', t1s: '19:30' });
    expect(got.s).toBe('check');
  });
  it('an answer that arrives after leaving the read changes nothing', () => {
    const v = at({ s: 'name' }, { name: 'Typed' });
    expect(step(v, 'found', { fill: FULL, oldDates: false })).toBe(v);
    expect(step(v, 'stopped', { stop: 'limit', fill: FULL, oldDates: false })).toBe(v);
  });
  it('a stopped read keeps the photo and what was found, and typing starts at the first gap', () => {
    let v = step(at({ s: 'start', hist: ['type'] }), 'flyer', { link: 'https://example.com/b', pay: ['Booking link'] });
    v = step(v, 'begin', { to: 'read', from: 'flyer' });
    v = step(v, 'stopped', { stop: 'notcourse', fill: { name: 'Found it' }, oldDates: false });
    v = step(v, 'hand');
    expect(v.d).toMatchObject({ s: 'first', chain: true, hist: ['type', 'start'], stop: '', a: { photo: true, name: 'Found it', link: 'https://example.com/b' } });
    expect(step(v, 'back').d.s).toBe('start');
  });
  it('another flyer takes back only what the first one filled', () => {
    let v = step(at({ s: 'start' }, { amt: '50' }), 'flyer', { link: 'https://one.example/b', pay: ['Booking link'] });
    v = step(step(v, 'begin', { to: 'read', from: 'flyer' }), 'found', { fill: { name: 'One', t1s: '19:00' }, oldDates: false });
    v = step(v, 'set:t1e', '20:00'); // the times line is the person's now
    v = step(step(v, 'redo'), 'flyer', {});
    expect(v.d.a).toMatchObject({ name: '', link: '', pay: [], amt: '50', t1s: '19:00', t1e: '20:00', photo: true });
  });
  it('another link takes back what the last read filled; a flyer photo stays', () => {
    let v = step(at({ s: 'start' }), 'flyer', { link: 'https://qr.example/b', pay: ['Booking link'] });
    v = step(step(v, 'begin', { to: 'read', from: 'link' }), 'stopped', { stop: 'notcourse', fill: { name: 'Party', venue: 'Wrong', link: 'https://party.example/' }, oldDates: false });
    v = step(step(v, 'go', 'start'), 'begin', { to: 'read', from: 'link' });
    v = step(v, 'found', { fill: { name: 'Right', link: 'https://right.example/' }, oldDates: false });
    expect(v.d).toMatchObject({ photoFrom: 'flyer', a: { name: 'Right', venue: '', link: 'https://right.example/', photo: true } });
  });
  it('a flyer never replaces the photo the person picked', () => {
    const v = step(step(at({ s: 'start' }), 'photo', true), 'flyer', {});
    expect(v.d.photoFrom).toBe('own');
    expect(step(v, 'redo').d.a.photo).toBe(true);
  });
  it('"Try another" keeps a photo picked after the flyer, an added date and a typed line left out', () => {
    const read = step(step(at({ s: 'read' }), 'flyer', {}), 'found', { fill: { often: 'Dates I pick', picked: ['2099-01-13'] }, oldDates: false });
    const photo = step(step(read, 'photo', true), 'redo');
    expect(photo.d).toMatchObject({ photoFrom: 'own', a: { photo: true } });
    const dated = step(step(read, 'set:picked', ['2099-01-13', '2099-01-20']), 'redo');
    expect(dated.d.a).toMatchObject({ often: 'Dates I pick', picked: ['2099-01-13', '2099-01-20'] });
    const off = step(step(read, 'set:venue', 'My Hall'), 'tg', 'venue');
    expect(step(off, 'redo').d.a.out).toHaveProperty('venue');
  });
  it('Back is one screen and empties nothing; the email and the read are left for good', () => {
    let v = at({ hist: [] }, FULL);
    for (const [a, x] of [['go', 'start'], ['begin', { to: 'gate', from: 'link' }], ['go', 'gcode'], ['authed'], ['found', { fill: {}, oldDates: false }], ['edit', 'name']] as const) v = step(v, a, x);
    expect(v.d.hist).toEqual(['type', 'start', 'check']);
    const seen = [v.d.s];
    while (v.d.hist.length) { v = step(v, 'back'); seen.push(v.d.s); }
    expect(seen).toEqual(['name', 'check', 'start', 'type']);
    expect(v.d.a).toMatchObject(FULL);
  });
  it('Publish goes to the first gap, or to the date when it is over', () => {
    expect(step(at({ s: 'check' }, { ...FULL, venue: '' }), 'publish').d).toMatchObject({ s: 'venue', chain: true });
    expect(step(at({ s: 'check' }, { ...FULL, start: '2020-01-07' }), 'publish').d.s).toBe('many');
    expect(step(at({ s: 'check' }, FULL), 'publish').d.s).toBe('check');
  });
  it('unticking and ticking a line gives the same answer back, venue id included', () => {
    const v = at({ s: 'check' }, { ...FULL, venueId: 'v1' });
    const off = step(v, 'tg', 'venue');
    expect(off.d.a).toMatchObject({ venue: '', venueId: '' });
    expect(step(off, 'tg', 'venue').d.a).toEqual(v.d.a);
  });
  it('starting again is a new course with a new key', () => {
    const v = at({}, FULL);
    const w = step(v, 'wipe');
    expect(w.d.a).toEqual(BLANK);
    expect(w.d.key).not.toBe(v.d.key);
  });
  it.each([
    ['nothing', {}, false], ['first class over', { ...FULL, start: '2026-12-01' }, true], ['ahead', FULL, false], ['today', { ...FULL, start: TODAY, days: [0] }, false],
    ['a picked date over', { often: 'Dates I pick', picked: ['2026-12-01', '2027-02-01'] }, true], ['only a start date, over', { start: '2026-12-01' }, true],
  ])('past: %s', (_n, a, want) => expect(isPast({ ...BLANK, ...(a as Partial<Answers>) }, TODAY)).toBe(want));
  it('fillEmpty leaves a free course without an amount', () => expect(fillEmpty({ ...BLANK, free: true }, { amt: '60' })).toEqual({}));
  it('no more than 16 dates, no date twice', () => {
    const picked = Array.from({ length: 16 }, (_, i) => `2027-02-${String(i + 1).padStart(2, '0')}`);
    expect(step(at({}, { picked }), 'adddate', '2027-03-01').d.a.picked).toHaveLength(16);
    expect(step(at({}, { picked: ['2027-02-01'] }), 'adddate', '2027-02-01').d.a.picked).toHaveLength(1);
  });
});

describe('kept on the phone', () => {
  afterEach(() => { localStorage.clear(); vi.restoreAllMocks(); });
  it('comes back whole, without the sign-in code', () => {
    const { d } = at({ s: 'many', hist: ['type', 'start'], chain: true, sentTo: 'a@b.example' }, { ...FULL, code: '123456', odd: { '2099-01-13': { date: '2099-01-14', s: '19:00', e: '20:00' } } });
    expect(saveDraft(d)).toBe(true);
    expect(loadDraft()).toEqual({ ...d, a: { ...d.a, code: '' } });
  });
  it.each([['', null], ['{', null], ['[]', null], ['{"v":2,"key":"k","a":{}}', null], ['{"v":1,"key":"k"}', null]])('%s is no draft', (text, want) => expect(readDraft(text)).toBe(want));
  it('a wrong shape starts empty, the rest stays', () => {
    const d = readDraft(JSON.stringify({ v: 1, key: 'k', s: 'nowhere', hist: ['type', 7, 'live'], a: { name: 'Kept', days: ['x'], n: '6', odd: { a: 1 } } }));
    expect(d).toMatchObject({ s: 'type', hist: ['type'], a: { name: 'Kept', days: [], n: 0, odd: {} } });
  });
  it('storage that refuses says so', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError'); });
    expect(saveDraft(at({ s: 'name' }, FULL).d)).toBe(false);
  });
  it('an untouched start is nothing to carry on with; an email alone is not a course', () => {
    expect(isEmpty(newDraft())).toBe(true);
    expect(isEmpty(at({}, { me: 'a@b.example' }).d)).toBe(true);
    expect(isEmpty(at({}, { photo: true }).d)).toBe(false);
  });
  it('a chosen sign-out clears it; signing in, or a session that ends, does not', () => {
    const drop = vi.fn();
    vi.stubGlobal('indexedDB', { deleteDatabase: drop });
    expect(PERSON_SCOPED_LOCAL_KEYS).toContain(COURSE_DRAFT_KEY);
    saveDraft(at({}, FULL).d);
    clearPreviousPersonStorage(false);
    clearPreviousPersonStorage(true);
    expect(loadDraft()).not.toBeNull();
    expect(drop).not.toHaveBeenCalledWith(COURSE_PHOTO_DB);
    clearPersonScopedStorage();
    expect(loadDraft()).toBeNull();
    expect(drop).toHaveBeenCalledWith(COURSE_PHOTO_DB);
    vi.unstubAllGlobals();
  });
  it('a photo too big for the phone is kept smaller; when not even that fits, it says so', async () => {
    const file = new File(['x'], 'f.jpg', { type: 'image/jpeg' });
    const shrink = vi.fn(async (_f: Blob, _d?: unknown, l?: { maxEdge: number }) => ({ blob: new Blob([l ? 'small' : 'big picture']) }));
    const drop = vi.fn(async () => {});
    const fits = await shrinkAndKeep('flyer', file, { shrink: shrink as never, keep: async (_s, b) => b.size < 6, drop });
    expect(fits).toMatchObject({ kept: true });
    expect(await shrinkAndKeep('flyer', file, { shrink: shrink as never, keep: async () => false, drop })).toMatchObject({ kept: false, photo: expect.any(Blob) });
    expect(drop).toHaveBeenCalledWith('flyer'); // the picture before it never comes back instead
    expect(await shrinkAndKeep('flyer', new File(['x'], 'f.pdf', { type: 'application/pdf' }))).toHaveProperty('problem');
  });
});

describe('around the page', () => {
  it('the emailed link of a new account comes back here, and the profile question waits', () => {
    expect(isTaskReturnTo('/add-course')).toBe(true);
    expect(postLoginDecision({ pending: true, skipped: false, status: 'incomplete', pathname: '/add-course' })).toBe('wait');
  });
  it('the same place: by name or full postcode only', () => {
    const list = [HALL, venue('v2', 'Other', 'N1 9GU')];
    expect(nearVenue(list, 'example hall', '')?.id).toBe('v1');
    expect(nearVenue(list, 'New place', 'n19gu')?.id).toBe('v2');
    expect(nearVenue(list, 'New place', 'N1')).toBeNull();
    expect(nearVenue([venue('v3', 'No code')], 'New place', '')).toBeNull();
  });
});

describe('typed price (P1011)', () => {
  // The box reads on leaving (readCoursePrice, coursePriceBoxes.test.tsx); while typing the text stays as typed.
  it.each(['\u00a360', ' \u00a3 7.50', '1,000', '7,50'])('%s', (typed) => {
    expect(step(at(), 'set:amt', typed).d.a.amt).toBe(typed);
    expect(step(at(), 'set:amt1', typed).d.a.amt1).toBe(typed);
  });
});
