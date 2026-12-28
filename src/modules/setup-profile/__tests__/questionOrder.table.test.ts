/** The one order: basics, musts, then the ones that can be skipped. Every shape the live data holds (2026-12-28 survey). */
import { describe, expect, it } from 'vitest';
import { PROFILE_FIELDS, type ProfileField } from '@/lib/profileCompletion';
import { BASIC_TITLE, EXTRAS, MUSTS, asksWhatIsMissing, orderedQuestions, pageComesFirst, questionsHref, thingsLeft, type ExtraKey, type MustKey } from '../questionOrder';

const day = 24 * 60 * 60 * 1000;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

describe('orderedQuestions + thingsLeft', () => {
  it.each<[string, ProfileField[], MustKey[], ExtraKey[], string[], number, string | null, ExtraKey[]]>([
    ['everything, handed over backwards', [...PROFILE_FIELDS].reverse(), [...MUSTS].reverse(), [...EXTRAS].reverse(), [], 8, 'What do we call you?', [...EXTRAS]],
    ['after paying', [...PROFILE_FIELDS], ['nationality', 'start_year', 'partner'], ['styles'], [], 7, 'What do we call you?', ['styles']],
    ['photo and musts', ['avatar_url'], ['partner', 'nationality'], [], [], 3, 'Show us your face', []],
    ['photo only', ['avatar_url'], [], [], [], 1, 'Show us your face', []],
    ['musts only', [], ['nationality', 'start_year', 'partner'], ['bio'], ['bio'], 3, 'Where are your roots?', []],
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
  it('every basic has a heading', () => expect(PROFILE_FIELDS.every((f) => BASIC_TITLE[f])).toBe(true));
});

describe('who /app/welcome asks only what is missing', () => {
  it.each([
    ['a button', '1', ago(1000), '/app/tickets', true],
    ['a button, account age unknown', '1', undefined, null, true],
    ['signing up', null, ago(1000), null, false],
    ['a member past 24 hours', null, ago(2 * day), null, true],
    ['age unknown, no button', null, undefined, null, false],
    ['a member on the way to an organiser page', null, ago(2 * day), '/account/o', false],
    ['a button cannot override the organiser page', '1', ago(2 * day), '/account/p3', false],
  ])('%s', (_n, ask, created, returnTo, want) => {
    expect(asksWhatIsMissing(ask, created, returnTo)).toBe(want);
  });
  it('My tickets is not an organiser page', () => expect(pageComesFirst('/account/my-tickets')).toBe(false));
  it('the way back rides along', () => {
    expect(questionsHref('/app/tickets?o=1')).toBe('/app/welcome?returnTo=%2Fapp%2Ftickets%3Fo%3D1&ask=1');
    expect(questionsHref('//evil.example')).toBe('/app/welcome?ask=1');
  });
});
