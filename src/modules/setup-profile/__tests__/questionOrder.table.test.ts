/** The one order: basics, musts, then the ones that can be skipped. Every shape the live data holds (2026-12-28 survey). */
import { describe, expect, it } from 'vitest';
import { PROFILE_FIELDS, type ProfileField } from '@/lib/profileCompletion';
import { WORDS } from '../moreQuestionData';
import { BASIC_TITLE, EXTRAS, EXTRA_TITLE, MUSTS, firstTitle, asksWhatIsMissing, eventWayOut, nameRefused, orderedQuestions, pageComesFirst, questionsHref, thingsLeft, type ExtraKey, type MustKey } from '../questionOrder';

const day = 24 * 60 * 60 * 1000;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

describe('orderedQuestions + thingsLeft', () => {
  it.each<[string, ProfileField[], MustKey[], ExtraKey[], string[], number, string | null, ExtraKey[]]>([
    ['everything, handed over backwards', [...PROFILE_FIELDS].reverse(), [...MUSTS].reverse(), [...EXTRAS].reverse(), [], 7, 'What do we call you?', [...EXTRAS]],
    ['after paying', [...PROFILE_FIELDS], ['start_year', 'partner'], ['styles'], [], 6, 'What do we call you?', ['styles']],
    ['photo and musts', ['avatar_url'], ['partner', 'nationality'], [], [], 2, 'Show us your face', []],
    ['photo only', ['avatar_url'], [], [], [], 1, 'Show us your face', []],
    ['musts only', [], ['start_year', 'partner'], ['bio'], ['bio'], 2, 'When did you start dancing?', []],
    ['the old server list still names the country: never counted', [], ['nationality', 'start_year', 'partner'], ['bio'], ['bio'], 2, 'When did you start dancing?', []],
    ['only the country, old server list: nothing left', [], ['nationality'], [], [], 0, null, []],
    ['one must', [], ['partner'], [], [], 1, 'Looking for a dance partner?', []],
    ['WhatsApp only', [], ['whatsapp'], [], [], 1, 'What is your WhatsApp?', []],
    ['optional only: nothing counted', [], [], ['bio', 'languages'], ['languages'], 0, null, ['bio']],
    ['a must is never skipped', [], ['partner'], ['bio'], ['partner', 'bio'], 1, 'Looking for a dance partner?', []],
    ['nothing', [], [], [], [], 0, null, []],
  ])('%s', (_n, basics, musts, extras, skipped, left, next, extrasOut) => {
    const q = orderedQuestions({ basics, musts, extras }, skipped);
    expect(q.basics).toEqual(PROFILE_FIELDS.filter((k) => basics.includes(k)));
    expect(q.musts).toEqual(MUSTS.filter((k) => musts.includes(k)));
    expect(q.extras).toEqual(extrasOut);
    expect(thingsLeft(q)).toEqual(left === 0 ? null : { left, next });
  });
  it('the optional headings are the screens\u2019 own, and the first one named is the first one asked', () => {
    for (const k of EXTRAS) expect(EXTRA_TITLE[k]).toBe(WORDS[k].title);
    const q = (basics: ProfileField[], musts: MustKey[], extras: ExtraKey[]) => firstTitle({ basics, musts, extras });
    expect(q(['dance_role'], ['partner'], ['bio'])).toBe('Lead, follow, or both?');
    expect(q([], ['partner'], ['bio'])).toBe('Looking for a dance partner?');
    expect(q([], [], ['bio'])).toBe('Say a little about you');
    expect(q([], [], [])).toBeNull();
  });
  it('every basic has a heading', () => expect(PROFILE_FIELDS.every((f) => BASIC_TITLE[f])).toBe(true));
});

describe('a first name the server refuses', () => {
  const KEPT = 'That name did not pass our rules, so we kept Ana. Try another.';
  it.each<[string, string | null | undefined, string | null, string | null, string | null]>([
    ['refused, old name kept', 'Xx', 'Ana', 'Ana', KEPT],
    ['refused, no old name', 'Xx', null, null, 'That name did not pass our rules. Try another.'],
    ['saved', 'Bea', 'Ana', 'Bea', null],
    ['capitals tidied', 'BEA', 'Ana', 'Bea', null],
    ['the same name again', ' ana ', 'Ana', 'Ana', null],
    ['tidied into something new', 'Bea!!', 'Ana', 'Bea', null],
    ['no name sent', undefined, 'Ana', 'Ana', null],
  ])('%s', (_n, sent, old, saved, want) => expect(nameRefused(sent, old, saved)).toBe(want));
  it('only an event page is "Back to the event"', () => expect(['/event/e1?x=1', '/events', '/app/home'].map(eventWayOut)).toEqual(['Back to the event', null, null]));
});

describe('who /app/welcome asks only what is missing', () => {
  it.each([
    ['a button', '1', ago(1000), '/app/tickets', true],
    ['a button, account age unknown', '1', undefined, null, true],
    ['sent at sign-in', 'signin', ago(1000), '/event/e1', true],
    ['signing up', null, ago(1000), null, false],
    ['a member past 24 hours', null, ago(2 * day), null, true],
    ['age unknown, no button', null, undefined, null, false],
    ['a member on the way to an organiser page: the required ones too', null, ago(2 * day), '/account/o', true],
    ['a button, on the way to the organiser page', '1', ago(2 * day), '/account/p3', true],
  ])('%s', (_n, ask, created, _returnTo, want) => {
    expect(asksWhatIsMissing(ask, created)).toBe(want);
  });
  it('My tickets is not an organiser page', () => expect(pageComesFirst('/account/my-tickets')).toBe(false));
  it('the way back rides along', () => {
    expect(questionsHref('/app/tickets?o=1')).toBe('/app/welcome?returnTo=%2Fapp%2Ftickets%3Fo%3D1&ask=1');
    expect(questionsHref('//evil.example')).toBe('/app/welcome?ask=1');
    expect(questionsHref('/', 'signin')).toBe('/app/welcome?returnTo=%2F&ask=signin');
    expect(questionsHref(null, 'signin')).toBe('/app/welcome?ask=signin');
  });
});
