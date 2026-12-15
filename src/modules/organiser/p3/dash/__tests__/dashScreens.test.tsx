// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { buildDash, type DashInput, type DashNight, type ProfileStep } from '../dashModel';

const night = (n: number, o: Partial<DashNight> = {}): DashNight => ({
  key: `n${n}`, date: `2026-12-${String(10 + n).padStart(2, '0')}`, when: `Friday ${10 + n} December, 8pm`, name: `Night ${n}`,
  cancelled: false, going: 0, opens: 0, taps: {}, ticketsSold: 0, ...o,
});
const steps = (doneKeys: string[]): ProfileStep[] => [
  { key: 'bio', label: 'Bio', sentence: 'Tell dancers who you are.', button: 'Add a bio', done: false },
  { key: 'logo', label: 'Logo', sentence: 'A logo helps people spot you.', button: 'Add a logo', done: false },
].map((s) => ({ ...s, done: doneKeys.includes(s.key) })) as ProfileStep[];
const base: DashInput = {
  load: 'ready', seat: 'owner', nights: [], upcomingDates: 0, pageLink: 'https://bachatacalendar.com/organiser/x', profileSteps: steps([]),
  cityOrganisers: 2, cityAverage: 4.2, sellingViaUs: false, teamCount: 1,
};
const many = Array.from({ length: 12 }, (_, i) => night(i + 1, { going: 3, opens: 1200 }));

const SHAPES: Record<string, DashInput> = {
  new: base,
  upcoming: { ...base, nights: [night(1, { going: 12, opens: 248 }), night(2, { opens: 5 }), night(3)], upcomingDates: 3 },
  zero: { ...base, nights: [night(1), night(2), night(3)], upcomingDates: 3 },
  huge: { ...base, nights: many, upcomingDates: 222, cityOrganisers: 47 },
  cancelled: { ...base, nights: [night(1, { cancelled: true }), night(2, { going: 2, opens: 9 }), night(3)], upcomingDates: 2 },
  selling: { ...base, sellingViaUs: true, nights: [night(1, { going: 4, opens: 40, ticketsSold: 7 })], upcomingDates: 1 },
  contributor: { ...base, seat: 'contributor', nights: [night(1, { going: 4, opens: 40 })], upcomingDates: 1 },
  loading: { ...base, load: 'loading' },
  error: { ...base, load: 'error' },
};


describe('organiser dash model x shape', () => {

  it('1: city average only with 5+ organisers (and a read)', () => {
    expect(buildDash({ ...SHAPES.huge }).cityAverage).not.toBeNull();
    expect(buildDash({ ...SHAPES.huge, cityOrganisers: 4 }).cityAverage).toBeNull();
    expect(buildDash({ ...SHAPES.huge, cityAverage: null }).cityAverage).toBeNull();
    expect(buildDash(SHAPES.upcoming).cityAverage).toBeNull();
  });




  it('3b: only cancelled nights -> no live night, not a headline', () => {
    const m = buildDash({ ...base, nights: [night(1, { cancelled: true })], upcomingDates: 0 });
    expect(m.hero?.kind).toBe('no-live-night');
    expect(m.nightsRow).toBeNull();
  });

  it('4: profile row has separate label and sentence, one control named for the step', () => {
    const m = buildDash({ ...base, profileSteps: steps(['bio']) });
    expect(m.profile?.next?.key).toBe('logo');
    expect(m.profile?.control?.label).toBe('Add a logo');
    expect(m.profile?.next?.sentence).toMatch(/^[A-Z]/);
    expect(buildDash({ ...base, profileSteps: steps(['bio', 'logo']) }).profile?.complete).toBe(true);
  });

  it('5: no page link -> Share disabled with a reason, never a made-up link', () => {
    const m = buildDash({ ...base, pageLink: null });
    expect(m.sharePage.disabled).toBe(true);
    expect(m.sharePage.reason).toBeTruthy();
  });





  it('new: first-night hero with New event; no rail, no nights row', () => {
    const m = buildDash(SHAPES.new);
    expect(m.hero?.kind).toBe('first-night');
    expect(m.rail).toEqual([]);
    expect(m.nightsRow).toBeNull();
    expect(m.team.line).toBe('Only you so far.');
  });

  it('huge: rail capped, See all N dates, 5-digit numbers formatted', () => {
    const m = buildDash(SHAPES.huge);
    expect(m.rail.length).toBeLessThanOrEqual(4);
    expect(m.seeAll?.label).toBe('See all 222 dates');
    expect(m.nightsRow?.text).toBe('222 nights coming up');
  });

});

describe('review fixes round', () => {


  it('2: unknown opens (null) never claim nobody found the night', () => {
    const m = buildDash({ ...base, nights: [night(1, { opens: null })], upcomingDates: 1 });
    expect(m.hero?.kind).toBe('share');
    expect(m.hero?.title).not.toMatch(/No one/i);
    expect(m.hero?.actionLabel).toBe('Share this night');
    expect(buildDash({ ...base, nights: [night(1, { going: 3, opens: null })], upcomingDates: 1 }).hero?.headline).toBe('3 going');
  });

  it('3: opens are never drawn on Home (slice 2, owner decision 5)', () => {
    expect(buildDash({ ...base, nights: [night(1, { opens: 9 })], upcomingDates: 1 }).hero?.headline).toBeNull();
  });

});
