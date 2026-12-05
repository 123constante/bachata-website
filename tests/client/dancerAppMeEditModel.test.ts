/**
 * W2c model: the one mapping Me and Edit share, and the Edit form's rules.
 * Table-driven; the "red-first" mutants are in dancerAppMeEdit.test.tsx.
 */
import { describe, expect, it } from 'vitest';
import { DANCER_SHAPES, DANCER_SHAPE_NAMES, makeProfile } from '@/modules/dancer-app/api/fixtures';
import { STRENGTH_STEPS } from '@/modules/dancer-app/api/types';
import { DancerApiError, codeFromMessage } from '@/modules/dancer-app/api/errors';
import { parseMyDancerEdit } from '@/modules/dancer-app/api/rpc';
import { nextStepFor } from '@/modules/dancer-app/api/nextStep';
import {
  ACHIEVEMENT_ROWS_INVALID, ACHIEVEMENT_ROWS_MAX, ACHIEVEMENT_ROWS_TOO_MANY, ACHIEVEMENT_TEXT_NEEDED, achievementRowErrors, achievementRowsFromProfile, achievementYearMessage,
  addAchievementRow, fieldForKey, rowForSentIndex,
  BIO_MAX, NEXT_STEP, addChip, bandForYear, buildDelta, draftFromProfile, mainAction, nextStepCopy, parseLanguages,
  profileName, roleCityLine, saveDisabledReason, validateDraft, yearForBand, YEAR_BANDS,
} from '@/modules/dancer-app/screens/me/model';

const shapes = DANCER_SHAPE_NAMES.map((n) => [n, DANCER_SHAPES[n].profile] as const).filter(([, p]) => p !== null);

describe('untouched draft -> empty delta, on every production shape', () => {
  it.each(shapes)('%s', (_n, p) => {
    expect(buildDelta(p!, draftFromProfile(p!))).toEqual({});
    expect(validateDraft(draftFromProfile(p!), p!)).toEqual({});
    expect(saveDisabledReason({}, {}, false)).toBe('Nothing has changed yet. Edit a field above to save.');
  });
});

describe('main action and copy follow strength.next_step (one mapping)', () => {
  it.each(shapes)('%s', (_n, p) => {
    const a = mainAction(p!);
    const step = p!.strength.next_step;
    if (step === null) expect(a).toMatchObject({ label: 'Edit my profile', href: '/app/me/edit', isEdit: true });
    else expect(a.label).toBe(nextStepFor(p!)!.label);
    if (step !== null && step !== 'bio_social') expect(a.label).toBe(NEXT_STEP[step].label);
    expect(nextStepCopy(p!)).not.toBe('');
  });
  it('photo -> /app/me/photo; city -> edit with the city focused', () => {
    expect(mainAction(makeProfile({ first_name: 'A', based_city_id: 'c1000000-0000-4000-8000-000000000001', dance_role: 'Leader' })).href).toBe('/app/me/photo');
    expect(mainAction(makeProfile({ first_name: 'A' })).href).toBe('/app/me/edit?focus=city');
  });
  it('every strength step has a button', () => {
    for (const s of STRENGTH_STEPS) expect(NEXT_STEP[s].label.length).toBeGreaterThan(0);
  });
});

describe('name and role/city line', () => {
  it('the public rule (display name wins, 2026-12-05): typed display name, else first name + surname', () => {
    const n = (o: Partial<Parameters<typeof profileName>[0]>) =>
      profileName({ display_name: null, first_name: null, surname: null, hide_surname_publicly: false, ...o });
    expect(n({ display_name: 'Ana L', first_name: 'Ana' })).toBe('Ana L');
    expect(n({ display_name: 'Ana L', first_name: 'Ana', hide_surname_publicly: true })).toBe('Ana');
    expect(n({ display_name: 'Ana L' })).toBe('Ana L');
    expect(n({ first_name: 'Ana', surname: 'Lopez' })).toBe('Ana Lopez');
    expect(n({ first_name: 'Ana', surname: 'Lopez', hide_surname_publicly: true })).toBe('Ana');
    expect(n({})).toBe('No name yet');
  });
  it('Leader · London; Both for Lead and Follow', () => {
    expect(roleCityLine({ dance_role: 'Leader', city_name: 'London' })).toBe('Leader · London');
    expect(roleCityLine({ dance_role: 'Lead and Follow', city_name: null })).toBe('Both');
  });
});

describe('dancing-since bands map both ways', () => {
  const now = 2026;
  it.each([[2026, 'new'], [2025, 'one-two'], [2024, 'one-two'], [2023, 'three-five'], [2021, 'three-five'], [2020, 'six-plus'], [1990, 'six-plus']] as const)(
    'year %i -> %s', (y, band) => expect(bandForYear(y, now)).toBe(band),
  );
  it('band -> year -> same band', () => {
    for (const b of YEAR_BANDS) expect(bandForYear(yearForBand(b.id, now), now)).toBe(b.id);
  });
  it('null stays null', () => expect(bandForYear(null, now)).toBeNull());
});

describe('parsing', () => {
  it.each([
    ['English, Spanish', ['English', 'Spanish']],
    [' English ,, english,Spanish ', ['English', 'Spanish']],
    ['', []],
  ])('languages %j', (text, out) => expect(parseLanguages(text)).toEqual(out));
  it('chips: trims, dedupes, caps', () => {
    expect(addChip(['Obsesion'], '  obsesion ')).toEqual(['Obsesion']);
    expect(addChip([], '   ')).toEqual([]);
    expect(addChip(Array.from({ length: 20 }, (_, i) => `s${i}`), 'new')).toHaveLength(20);
  });
});

describe('validation mirrors the server codes', () => {
  const p = makeProfile({ first_name: 'Ana', based_city_id: 'c1000000-0000-4000-8000-000000000001', other_roles: ['teaching'] });
  const base = draftFromProfile(p);
  it.each([
    ['bio 1199', { bio: 'x'.repeat(1199) }, null],
    ['bio 1200', { bio: 'x'.repeat(1200) }, null],
    ['bio 1201', { bio: 'x'.repeat(BIO_MAX + 1) }, 'bio'],
    ['bio https', { bio: 'see https://x.co' }, 'bio'],
    ['bio www', { bio: 'see www.x.co' }, 'bio'],
    ['bio tld/', { bio: 'x.com/me' }, 'bio'],
    ['display name link', { display_name: 'http bad' }, 'display_name'],
    ['display name @', { display_name: 'a@b' }, 'display_name'],
    ['display name 41', { display_name: 'x'.repeat(41) }, 'display_name'],
    ['bad handle', { instagram: 'not a handle!' }, 'instagram'],
    ['good handle', { instagram: '@ana.dances' }, null],
    ['bad url', { website_url: 'ana.com' }, 'website_url'],
    ['good url', { website_url: 'https://ana.com' }, null],
    ['bad whatsapp', { whatsapp: 'call me' }, 'whatsapp'],
    ['good whatsapp', { whatsapp: '+44 7700 900123' }, null],
    ['first name cleared', { first_name: '  ' }, 'first_name'],
    ['city cleared', { based_city_id: '' }, 'based_city_id'],
  ] as const)('%s', (_n, over, field) => {
    const errs = validateDraft({ ...base, ...over }, p);
    expect(Object.keys(errs)).toEqual(field ? [field] : []);
  });
});

describe('delta: only changed keys, null to clear, WhatsApp rules', () => {
  const ana = makeProfile({ ...DANCER_SHAPES.completeAllExtras.profile! });
  it('one change -> one key', () => {
    expect(buildDelta(ana, { ...draftFromProfile(ana), nationality: 'FR' })).toEqual({ nationality: 'FR' });
  });
  it('cleared optional -> null / []', () => {
    const d = { ...draftFromProfile(ana), bio: '', instagram: '', surname: '', favorite_songs: [] as string[], dance_started_year: null };
    expect(buildDelta(ana, d)).toEqual({ bio: null, instagram: null, surname: null, favorite_songs: [], dance_started_year: null });
  });
  it('never sends first_name/city/photo clears (the draft is invalid instead)', () => {
    const d = draftFromProfile(ana);
    expect(Object.keys(validateDraft({ ...d, first_name: '' }, ana))).toContain('first_name');
  });
  it('pure dancer never produces a whatsapp key', () => {
    const pure = makeProfile({ ...DANCER_SHAPES.fourFieldComplete.profile! });
    const d = { ...draftFromProfile(pure), whatsapp: '+447700900123', show_whatsapp_publicly: false };
    expect(buildDelta(pure, d)).toEqual({});
  });
  it('person with a teaching role can change WhatsApp', () => {
    const t = DANCER_SHAPES.teacherWithWhatsapp.profile!;
    expect(buildDelta(t, { ...draftFromProfile(t), show_whatsapp_publicly: false })).toEqual({ show_whatsapp_publicly: false });
  });
});

describe('dated achievements (S5c part 1, achievementYearsFlag)', () => {
  const ON = { achievementYears: true, nowYear: 2026 };
  const OFF = { achievementYears: false, nowYear: 2026 };
  // Prod shape after admin#2724: legacy texts moved into the dated list, every year null.
  const moved = makeProfile({
    ...DANCER_SHAPES.completeAllExtras.profile!,
    achievements: ['Workshop helper', 'Comp finalist'],
    achievements_dated: [{ text: 'Workshop helper', year: null }, { text: 'Comp finalist', year: null }],
  });
  const withYear = (p: typeof moved, i: number, year: string) => {
    const d = draftFromProfile(p);
    return { ...d, achievementsDated: d.achievementsDated.map((r, j) => (j === i ? { ...r, year } : r)) };
  };

  it('moved prod shape: each achievement shows with an empty year box', () => {
    expect(draftFromProfile(moved).achievementsDated).toEqual([{ text: 'Workshop helper', year: '' }, { text: 'Comp finalist', year: '' }]);
  });
  it('legacy-only seed: dated list empty -> the legacy texts with no year', () => {
    const legacy = makeProfile({ achievements: ['A', 'B'], achievements_dated: [] });
    expect(achievementRowsFromProfile(legacy)).toEqual([{ text: 'A', year: '' }, { text: 'B', year: '' }]);
  });
  it('untouched save sends nothing, switch on or off, moved and legacy-only shapes', () => {
    const legacy = makeProfile({ achievements: ['A'], achievements_dated: [] });
    for (const p of [moved, legacy]) {
      expect(buildDelta(p, draftFromProfile(p), ON)).toEqual({});
      expect(buildDelta(p, draftFromProfile(p), OFF)).toEqual({});
    }
  });
  it('switch off sends the legacy key only, never achievements_dated', () => {
    const d = { ...draftFromProfile(moved), achievements: ['Workshop helper'], achievementsDated: [{ text: 'X', year: '2020' }] };
    expect(buildDelta(moved, d, OFF)).toEqual({ achievements: ['Workshop helper'] });
  });
  it('switch on sends achievements_dated only, never the legacy key', () => {
    const d = { ...withYear(moved, 1, '2024'), achievements: ['changed'] };
    expect(buildDelta(moved, d, ON)).toEqual({
      achievements_dated: [{ text: 'Workshop helper', year: null }, { text: 'Comp finalist', year: 2024 }],
    });
  });
  it('blank year -> null; blank rows dropped; texts trimmed', () => {
    const d = { ...draftFromProfile(moved), achievementsDated: [{ text: ' New ', year: ' ' }, { text: '', year: '' }] };
    expect(buildDelta(moved, d, ON)).toEqual({ achievements_dated: [{ text: 'New', year: null }] });
  });
  it.each([
    ['1949', false],
    ['1950', true],
    ['2027', true], // now + 1
    ['2028', false], // now + 2
    ['20', false],
  ] as const)('year %s accepted = %s (client check before send)', (year, ok) => {
    const d = withYear(moved, 0, year);
    const rowErrs = achievementRowErrors(d.achievementsDated, 2026);
    expect(rowErrs[0] === null).toBe(ok);
    if (!ok) expect(rowErrs[0]).toBe(achievementYearMessage(2026));
    expect('achievements' in validateDraft(d, moved, ON)).toBe(!ok);
  });
  it('a year with no text is refused on that row, not dropped', () => {
    const d = { ...draftFromProfile(moved), achievementsDated: [...draftFromProfile(moved).achievementsDated, { text: ' ', year: '2020' }] };
    expect(achievementRowErrors(d.achievementsDated, 2026)[2]).toBe(ACHIEVEMENT_TEXT_NEEDED);
    expect(validateDraft(d, moved, ON).achievements).toBe(ACHIEVEMENT_ROWS_INVALID);
  });
  it('5th row refused', () => {
    let rows = [{ text: 'a', year: '' }];
    for (let i = 0; i < 6; i += 1) rows = addAchievementRow(rows);
    expect(rows).toHaveLength(ACHIEVEMENT_ROWS_MAX);
    expect(addAchievementRow(rows)).toBe(rows);
  });
  it('more than 4 stored (legacy longer than the dated 4): every row shown, untouched sends nothing, a change is held back', () => {
    const six = makeProfile({ ...moved, achievements: ['a', 'b', 'c', 'd', 'e', 'f'], achievements_dated: ['a', 'b', 'c', 'd'].map((text) => ({ text, year: null })) });
    const d = draftFromProfile(six);
    expect(d.achievementsDated.map((r) => r.text)).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(buildDelta(six, d, ON)).toEqual({});
    const changed = withYear(six, 0, '2020');
    expect(validateDraft(changed, six, ON).achievements).toBe(ACHIEVEMENT_ROWS_TOO_MANY);
    const four = { ...changed, achievementsDated: changed.achievementsDated.slice(0, 4) };
    expect(validateDraft(four, six, ON)).toEqual({});
  });
  it('server error keeps typed rows: invalid_achievement_year DETAIL index -> the row on screen', () => {
    const rows = [{ text: 'a', year: '' }, { text: '', year: '' }, { text: 'b', year: '1900' }];
    const before = JSON.stringify(rows);
    const e = new DancerApiError(codeFromMessage('invalid_achievement_year'), 'invalid_achievement_year', '1');
    expect(e.code).toBe('invalid_achievement_year');
    expect(e.field).toBe('achievements_dated');
    expect(fieldForKey(e.field!)).toBe('achievements');
    // Sent list skipped the blank row: index 1 in the sent list is row 2 on screen.
    expect(rowForSentIndex(rows, e.detail)).toBe(2);
    expect(rowForSentIndex(rows, 'achievements_dated')).toBeNull();
    expect(JSON.stringify(rows)).toBe(before);
  });
  it('parser: never null, blank text dropped, year only when whole, max 4', () => {
    const p = parseMyDancerEdit({
      profile_id: 'p1',
      achievements_dated: [{ text: 'a', year: 2020 }, { text: ' ', year: 2021 }, { text: 'b', year: 2020.5 }, { text: 'c', year: '2019' }, { text: 'd' }, { text: 'e', year: 2000 }],
    });
    expect(p.achievements_dated).toEqual([{ text: 'a', year: 2020 }, { text: 'b', year: null }, { text: 'c', year: null }, { text: 'd', year: null }]);
    expect(parseMyDancerEdit({ profile_id: 'p1' }).achievements_dated).toEqual([]);
  });
});
