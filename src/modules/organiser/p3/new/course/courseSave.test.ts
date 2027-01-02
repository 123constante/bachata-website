import { describe, expect, it } from 'vitest';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { ownerPassesFromStored } from '@/modules/organiser/shared/seriesCommands';
import { blankCourse, canBeDraft, classDates, dateBad, WORDS, type CourseMake, type Now } from './courseMake';
import { courseFromWorkspace, coursePayload, courseRefusal } from './courseSave';

const uid = (n: number) => `00000000-0000-4000-9200-${String(n).padStart(12, '0')}`;
const ORG = uid(1);
const FACTS = { seriesId: uid(2), cityId: uid(3) };
const NOW: Now = { today: '2027-01-05', minutes: 20 * 60 };
const full: CourseMake = {
  ...blankCourse(), rule: 'sign_up_first', name: '  Example course ', venue: { id: uid(4), name: 'Example Hall', place: null, cityName: 'London' },
  cover: 'https://example.com/a.jpg', description: ' Start from zero. ', pattern: 'week', first: '2027-03-16', count: 4, start: '19:30', end: '20:30',
  level: 'beginner', teachers: [{ id: uid(5), name: 'Ana Example' }, { id: uid(6), name: 'Leo Example' }],
  price: '80', onePrice: '12.50', pay: ['cash', 'bank_transfer'], link: 'https://example.com/book',
};
const course = (patch: Partial<CourseMake> = {}): CourseMake => ({ ...full, ...patch });
const save = (patch: Partial<CourseMake> = {}, now = NOW) => coursePayload(course(patch), ORG, now, FACTS);
interface Item { title: string; type: string; start_time: string | null; end_time: string | null; level_keys: string[]; people: { profile_id: string; role: string; profile_type: string }[] }
const itemOf = (payload: Record<string, unknown>) => (payload.program as { days: { sections: { items: Item[] }[] }[] }).days[0].sections[0].items[0];

describe('dates in the payload', () => {
  // Weekly with a skip and the long fortnightly and monthly rows are the live planner's own answers (_course_plan_dates_v1).
  const rows: [string, Partial<CourseMake>, string, string[], string[]][] = [
    ['weekly', {}, 'weekly', ['2027-03-16', '2027-03-23', '2027-03-30', '2027-04-06'], []],
    ['weekly with a skip', { skipped: ['2027-03-30'] }, 'weekly', ['2027-03-16', '2027-03-23', '2027-04-06', '2027-04-13'], ['2027-03-30']],
    ['fortnightly over the clock change', { pattern: 'fortnight', first: '2027-10-19' }, 'fortnightly', ['2027-10-19', '2027-11-02', '2027-11-16', '2027-11-30'], []],
    ['fortnightly with a skip', { pattern: 'fortnight', first: '2027-10-19', count: 2, skipped: ['2027-11-02'] }, 'fortnightly', ['2027-10-19', '2027-11-16'], ['2027-11-02']],
    ['monthly', { pattern: 'month', first: '2028-02-29' }, 'monthly', ['2028-02-29', '2028-03-28', '2028-04-25', '2028-05-30'], []],
    ['monthly with a skip', { pattern: 'month', first: '2027-01-12', skipped: ['2027-02-09'] }, 'monthly', ['2027-01-12', '2027-03-09', '2027-04-13', '2027-05-11'], ['2027-02-09']],
    ['monthly on the last one', { pattern: 'month', first: '2027-03-31', count: 5, skipped: ['2027-04-28'] }, 'monthly', ['2027-03-31', '2027-05-26', '2027-06-30', '2027-07-28', '2027-08-25'], ['2027-04-28']],
    ['picked', { pattern: 'picked', picked: ['2027-03-20', '2027-03-16', '2027-04-01'] }, 'picked', ['2027-03-16', '2027-03-20', '2027-04-01'], []],
    ['picked, old skips left over', { pattern: 'picked', picked: ['2027-03-16', '2027-03-23'], skipped: ['2027-03-23'] }, 'picked', ['2027-03-16', '2027-03-23'], []],
  ];
  it.each(rows)('%s', (_n, patch, pattern, dates, skips) => {
    const p = save(patch);
    expect(classDates(course(patch))).toEqual(dates);
    expect(p).toMatchObject({ pattern, classes: dates.length, first_date: dates[0], skip_dates: skips });
    if (pattern === 'picked') expect(p.dates).toEqual(dates);
    else expect(p).not.toHaveProperty('dates');
  });
  it('drops skips outside the course, on no class day, or on the first class', () => {
    expect(save({ skipped: ['2027-03-09', '2027-03-16', '2027-03-24', '2027-12-07'] }).skip_dates).toEqual([]);
  });
  it('a date still in the box counts, one that has passed does not', () => {
    const picks = { pattern: 'picked' as const, picked: ['2027-03-16', '2027-03-20'] };
    expect(save({ ...picks, adding: '2027-03-18' }).dates).toEqual(['2027-03-16', '2027-03-18', '2027-03-20']);
    expect(save({ ...picks, adding: '2027-01-01' }).dates).toEqual(picks.picked);
  });
  it('agrees with canBeDraft on the smallest course', () => {
    const least = { ...blankCourse(), name: 'A', pattern: 'week' as const, first: '2027-03-16', count: 2 };
    const picks = (n: number) => Array.from({ length: n }, (_, i) => `2027-03-${String(i + 1).padStart(2, '0')}`);
    const all: CourseMake[] = [
      least, { ...least, name: ' ' }, { ...least, first: '' }, { ...least, pattern: null }, { ...least, count: 1 }, { ...least, count: 16 }, { ...least, count: 17 },
      ...[0, 1, 2, 16, 17].map((n) => ({ ...least, pattern: 'picked' as const, picked: picks(n) })),
    ];
    const kept = all.map((c) => {
      const p = coursePayload(c, ORG, NOW, FACTS);
      return !!p.name && !!p.first_date && !!p.pattern && (p.classes as number) >= 2 && (p.classes as number) <= 16;
    });
    expect(kept).toEqual(all.map(canBeDraft));
    expect(new Set(kept)).toEqual(new Set([true, false]));
  });
});

describe('the other answers', () => {
  it('sends every key, and only keys the server takes', () => {
    const keys = ['classes', 'default_city_id', 'default_cover_image_url', 'default_description', 'default_passes', 'default_ticket_url', 'default_venue_id',
      'first_date', 'late_join', 'name', 'organiser_id', 'pattern', 'payment_methods', 'program', 'signup_rule', 'skip_dates'];
    expect(Object.keys(save()).sort()).toEqual(keys);
    expect(Object.keys(coursePayload({ ...blankCourse(), name: 'A', pattern: 'week', first: '2027-03-16' }, ORG, NOW, FACTS)).sort()).toEqual(keys);
    expect(save()).toMatchObject({
      organiser_id: ORG, name: 'Example course', default_venue_id: uid(4), default_city_id: uid(3), default_description: 'Start from zero.',
      default_ticket_url: 'https://example.com/book', default_cover_image_url: 'https://example.com/a.jpg', payment_methods: 'bank_transfer,cash', signup_rule: 'sign_up_first', late_join: { rule: 'any' },
    });
  });
  it('cleared answers go as null or []', () => {
    const p = coursePayload(course({ venue: null, cover: null, description: ' ', link: ' ', pay: [], price: '', onePrice: '', teachers: [], level: null }), ORG, NOW, { ...FACTS, cityId: null });
    expect(p).toMatchObject({ default_venue_id: null, default_city_id: null, default_cover_image_url: null, default_description: null, default_ticket_url: null, payment_methods: null, default_passes: [] });
    expect(itemOf(p)).toMatchObject({ people: [], level_keys: [] });
  });
  it('sends no city while there is no venue, even when the page has one', () => {
    expect(coursePayload(course({ venue: null }), ORG, NOW, FACTS)).toMatchObject({ default_venue_id: null, default_city_id: null });
  });
  it.each(['blob:https://example.com/1', 'data:image/png;base64,AAAA'])('leaves out a picture not uploaded yet: %s', (cover) => {
    expect(save({ cover })).not.toHaveProperty('default_cover_image_url');
  });
  it('one class: title, times, level and teachers', () => {
    const item = itemOf(save());
    expect(item).toMatchObject({ title: 'Class', type: 'class', start_time: '19:30', end_time: '20:30', level_keys: ['beginner'] });
    expect(item.people.map((x) => [x.profile_id, x.role, x.profile_type])).toEqual([[uid(5), 'teaching', 'teacher'], [uid(6), 'teaching', 'teacher']]);
  });
  it.each([['', ''], ['19:30', ''], ['', '20:30'], ['20:30', '19:30']])('times %s to %s go as neither, the class still goes', (start, end) => {
    expect(itemOf(save({ start, end }))).toMatchObject({ title: 'Class', start_time: null, end_time: null });
  });
  it.each([['19:30', '19:32'], ['07:30', '20:30']])('an odd length the screen accepts, %s to %s, keeps its times', (start, end) => {
    expect(itemOf(save({ start, end }))).toMatchObject({ title: 'Class', start_time: start, end_time: end, level_keys: ['beginner'] });
  });
  it('prices: one class first, pounds, ids the owner rules accept, the same on a second save', () => {
    const passes = save().default_passes as { id: string; kind: string }[];
    expect(passes).toMatchObject([{ name: 'One class', kind: 'one_class', price: 12.5, currency: 'GBP' }, { name: 'Whole course', kind: 'course', price: 80, currency: 'GBP' }]);
    expect(ownerPassesFromStored(passes)).toEqual(passes);
    expect(new Set([...passes.map((p) => p.id), FACTS.seriesId]).size).toBe(3);
    expect((save({ price: '90', name: 'Other' }).default_passes as { id: string }[]).map((p) => p.id)).toEqual(passes.map((p) => p.id));
    expect((save({ onePrice: '' }).default_passes as { id: string }[]).map((p) => p.id)).toEqual([passes[1].id]);
  });
  it('free: no prices and no late rule, whatever was typed', () => {
    expect(save({ pay: ['free'] })).toMatchObject({ default_passes: [], late_join: null, payment_methods: 'free' });
  });
  it('late joining: asked with no price yet, not on drop in', () => {
    expect(save({ price: '', onePrice: '', late: 'no' })).toMatchObject({ default_passes: [], late_join: { rule: 'no' } });
    expect(save({ late: 'upto', upTo: 3 }).late_join).toEqual({ rule: 'upto', up_to: 3 });
    expect(save({ late: 'upto', upTo: 4 }).late_join).toEqual({ rule: 'any' });
    expect(save({ rule: 'drop_in' })).toMatchObject({ signup_rule: 'drop_in', late_join: null });
  });
});

describe('courseRefusal', () => {
  const no = (message: string, code = 'P0001') => courseRefusal({ message, code });
  const block = (name: string) => ({ kind: 'block', block: name });
  const dates = (words: string) => ({ kind: 'field', step: 'dates', field: 'cm-first', words });
  const failed = { kind: 'failed', words: 'Could not save. Your course is still here.' };
  it.each([
    ['permission_denied: quota_exceeded: organiser already has 25 open series (cap 25); x', block('limit')],
    ['permission_denied: quota_exceeded: organiser created 20 series in the last 24 hours (cap 20); x', block('daily')],
    ['permission_denied: series.upsert (create) needs a live organiser', block('rights')],
    ['permission_denied: series.upsert (create) needs organiser_ids naming one organiser the caller owns or manages', block('rights')],
    [`permission_denied: caller does not own series ${uid(2)}`, block('rights')],
    ['invalid_payload: first_class_started: x', block('started')],
    ['invalid_payload: past_date: x', block('started')],
    ['permission_denied: onboarding_incomplete', { kind: 'profile' }],
    ['onboarding_incomplete', { kind: 'profile' }],
    ['invalid_transition: course_is_live: x', { kind: 'already' }],
    ['invalid_payload: classes_required: x', dates(WORDS.count)],
    ['invalid_payload: classes_out_of_range: x', dates(WORDS.count)],
    ['invalid_payload: dates_count_mismatch: 3 dates for 4 classes', dates(WORDS.count)],
    ['invalid_payload: bad_pattern: x', dates(WORDS.far)],
    ['invalid_payload: bad_date: x', dates(WORDS.far)],
    ['invalid_payload: bad_dates: x', dates(WORDS.far)],
    ['invalid_payload: first_date_mismatch: x', dates(WORDS.far)],
    ['invalid_payload: first_date_required: x', dates(WORDS.far)],
    ['invalid_payload: bad_skip_dates: x', dates(WORDS.far)],
    ['invalid_payload: too_many_skips: x', dates(WORDS.skipMax)],
    ['invalid_payload: dates_too_far: x', dates(WORDS.endsFar)],
    ['publish_blocked: course_length_out_of_range', dates(WORDS.count)],
    ['publish_blocked: course_dates_mismatch', dates(WORDS.notLive)],
    ['invalid_payload: name_required: x', { kind: 'field', step: 'name', field: 'cm-name', words: null }],
    ['invalid_payload: bad_late_join: x', { kind: 'field', step: 'price', field: 'cm-upto', words: null }],
    ['invalid_payload: default_passes x', { kind: 'field', step: 'price', field: 'cm-price', words: WORDS.price }],
    ...['invalid_transition: course_not_a_draft: ended', 'invalid_transition: not_a_course', 'invalid_transition: organiser_is_fixed: x', 'date_has_people: x', 'invalid_payload: bad_request: x',
      'invalid_payload: bad_organiser: x', 'invalid_payload: unknown_keys: x', 'invalid_payload: key_reused: x', 'course_save_failed: x', 'invalid_payload: toString', 'publish_blocked: other',
      'x invalid_payload: past_date', 'something new', ''].map((m) => [m, failed] as [string, object]),
  ])('%s', (message, want) => expect(no(message)).toEqual(want));
  it('signed out, by the message or an expired sign-in', () => {
    expect(no('permission_denied: authentication_required', '42501')).toEqual({ kind: 'signedout' });
    expect(no('JWT expired', 'PGRST301')).toEqual({ kind: 'signedout' });
  });
  it('no answer, and errors with no shape at all', () => {
    expect(courseRefusal(new TypeError('Failed to fetch'))).toEqual({ kind: 'noanswer' });
    for (const e of [null, undefined, 'boom', {}]) expect(courseRefusal(e)).toEqual(failed);
  });
  it('dates I pick opens the box that is on the screen', () => {
    expect(courseRefusal({ message: 'invalid_payload: classes_required: x', code: 'P0001' }, 'picked')).toMatchObject({ step: 'dates', field: 'cm-add' });
  });
});

describe('a draft opened again', () => {
  const FIELDS = { default_venue_id: 'default_venue_id', default_description: 'default_description', default_cover_image_url: 'default_cover_image_url', default_ticket_url: 'default_ticket_url', payment_methods: 'payment_methods', signup_rule: 'signup_rule', late_join: 'late_join', passes: 'default_passes', name: 'name' };
  /** What the site stores for a save, as the workspace read gives it back: newest date first, the programme with stored keys. */
  const stored = (c: CourseMake) => {
    const p = coursePayload(c, ORG, NOW, FACTS);
    const item = itemOf(p);
    const programme = [{ day: { id: uid(10) }, sections: [{ section: { id: uid(11), kind: 'classes' }, items: [{
      item: { ...item, id: uid(12), start_time: item.start_time && `${item.start_time}:00`, end_time: item.end_time && `${item.end_time}:00` },
      people: item.people.map((x) => ({ ...x, display_name: c.teachers.find((t) => t.id === x.profile_id)?.name })),
    }] }] }];
    const series = { id: FACTS.seriesId, format: 'course', lifecycle_status: 'draft', default_start_date: p.first_date, ...Object.fromEntries(Object.entries(FIELDS).map(([k, from]) => [k, p[from] ?? null])) };
    const dates = classDates(c).map((d, i) => ({ id: `o${i}`, occurrence_date: d, lifecycle_status: 'scheduled', materialised_start_utc: null, block_no: null })).reverse();
    return { ws: { series, dates, program: programme } as unknown as EventWorkspace, programme };
  };
  const shapes: [string, Partial<CourseMake>, CourseMake['pattern']][] = [
    ['weekly', {}, 'week'], ['fortnightly', { pattern: 'fortnight' }, 'fortnight'], ['monthly', { pattern: 'month' }, 'picked'],
    ['with a gap', { skipped: ['2027-03-30'] }, 'picked'], ['picked', { pattern: 'picked', picked: ['2027-03-16', '2027-03-17', '2027-04-01'] }, 'picked'],
    ['16 weekly classes', { count: 16 }, 'week'],
  ];
  it.each(shapes)('%s: the same dates come back, with no guessed skip', (_n, patch, pattern) => {
    const c = course(patch);
    const { ws, programme } = stored(c);
    const back = courseFromWorkspace(ws, programme);
    expect(classDates(back)).toEqual(classDates(c));
    expect(back).toMatchObject({ pattern, skipped: [], count: classDates(c).length });
    expect(coursePayload(back, ORG, NOW, FACTS)).toMatchObject({ first_date: classDates(c)[0], classes: classDates(c).length });
  });
  it.each(shapes)('%s: a copy on this phone with the same dates keeps its pattern; one with other dates does not', (_n, patch) => {
    const c = course(patch);
    const { ws, programme } = stored(c);
    expect(coursePayload(courseFromWorkspace(ws, programme, c), ORG, NOW, FACTS)).toEqual(coursePayload(c, ORG, NOW, FACTS));
    const other = course({ first: '2027-05-04' });
    expect(classDates(courseFromWorkspace(ws, programme, other))).toEqual(classDates(c));
  });
  it.each([
    ['monthly', { pattern: 'month' }, 'monthly'], ['with a gap', { skipped: ['2027-03-30'] }, 'weekly'],
  ] as [string, Partial<CourseMake>, string][])('%s: no copy on this phone, the stored pattern comes back', (_n, patch, pattern) => {
    const c = course(patch);
    const { ws, programme } = stored(c);
    const terms = { pattern, skip_dates: c.skipped };
    expect(coursePayload(courseFromWorkspace(ws, programme, null, terms), ORG, NOW, FACTS)).toEqual(coursePayload(c, ORG, NOW, FACTS));
    // A stored pattern that no longer gives these dates is not used.
    expect(courseFromWorkspace(ws, programme, null, { pattern: 'fortnightly', skip_dates: [] })).toMatchObject({ pattern: 'picked' });
  });
  it('every other answer comes back; the venue as its id', () => {
    const { ws, programme } = stored(full);
    expect(courseFromWorkspace(ws, programme)).toEqual({
      ...full, name: 'Example course', description: 'Start from zero.', pay: ['bank_transfer', 'cash'], venue: { id: uid(4), name: '', place: null, cityName: null },
    });
  });
  it('drop in, and up to class 3', () => {
    for (const patch of [{ rule: 'drop_in' as const }, { late: 'upto' as const, upTo: 3 }]) {
      const { ws, programme } = stored(course(patch));
      expect(courseFromWorkspace(ws, programme)).toMatchObject(patch);
    }
  });
  it('an almost empty draft: no dates, no programme; a cancelled date is not a class', () => {
    const { ws } = stored(full);
    const bare = { ...ws, series: { id: uid(2), name: 'A', default_start_date: '2027-03-16', course_total_sessions: 6 }, dates: [] } as unknown as EventWorkspace;
    expect(courseFromWorkspace(bare, null)).toEqual({ ...blankCourse(), name: 'A', first: '2027-03-16', count: 6, cover: undefined });
    const off = { ...ws, dates: ws.dates.map((d) => (d.occurrence_date === '2027-03-23' ? { ...d, lifecycle_status: 'cancelled' } : d)) };
    expect(classDates(courseFromWorkspace(off, null))).toEqual(['2027-03-16', '2027-03-30', '2027-04-06']);
  });
});

describe('a class today, London clock', () => {
  it('has started at 8pm, has not at 7pm', () => {
    expect(dateBad(NOW.today, '19:30', NOW)).toBe(WORDS.started);
    expect(dateBad(NOW.today, '19:30', { ...NOW, minutes: 19 * 60 })).toBeNull();
    const picks = { pattern: 'picked' as const, picked: ['2027-03-16', '2027-03-20'], adding: NOW.today };
    expect(save(picks).dates).toHaveLength(2);
    expect(save(picks, { ...NOW, minutes: 19 * 60 }).dates).toHaveLength(3);
  });
});
