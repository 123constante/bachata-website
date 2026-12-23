// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://www.bachatacalendar.co.uk/app/home"}
/** The photo card: the one rule, the addresses its button uses, "Not now" (3 days, site-wide, cleared at sign-out). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigationType } from 'react-router-dom';

const h = vi.hoisted(() => ({ bridge: true }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig()) as { flags: Record<string, unknown> };
  const three = ['eventSignupQuestions', 'dancerSignupPoster', 'signinHint'];
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (three.includes(k as string) ? h.bridge : t[k as string]) }) };
});

import { eventReturnFromBridge, photoDoorHref, photoOnly, photoScreenHref } from '@/lib/authRouting';
import { clearPersonScopedStorage } from '@/lib/personScopedStorage';
import { DANCER_SHAPES } from '../../../api/fixtures';
import PhotoNudgeCard from '../PhotoNudgeCard';
import { PHOTO_LATER_COOKIE, photoNudgeDue, usePhotoNudge } from '../photoNudge';
import { returnPathFor } from '../photoScreenDeps';

const DAY = 24 * 60 * 60 * 1000;
const EVENT = 'https://night.bachatacalendar.co.uk/event/abc?date=2099-01-02';

const Home = ({ due = true }: { due?: boolean }) => {
  const nudge = usePhotoNudge(due);
  return nudge.show ? <PhotoNudgeCard to="/app/me/photo" onNotNow={nudge.notNow} /> : <p>line</p>;
};
const show = (due = true) => render(<MemoryRouter><Home due={due} /></MemoryRouter>);
const card = () => screen.queryByTestId('photo-nudge-card');

beforeEach(() => { h.bridge = true; clearPersonScopedStorage(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('photoOnly: the photo is the one thing missing', () => {
  it.each([
    [['avatar_url'], true],
    [['photo'], true],
    [[], false],
    [['first_name'], false],
    [['based_city_id', 'avatar_url'], false],
    [['first_name', 'based_city_id', 'dance_role', 'avatar_url'], false],
  ])('%j -> %s', (missing, want) => expect(photoOnly(missing as string[])).toBe(want));

  it.each([
    ['noPhoto', true],
    ['emptyStub', false],
    ['nameCityOnly', false],
    ['fourFieldComplete', false],
    ['completeAllExtras', false],
  ] as const)('the profile shape %s -> %s', (shape, want) => expect(photoNudgeDue(DANCER_SHAPES[shape].profile!)).toBe(want));
});

describe('the addresses', () => {
  it('inside /app: return = after the save, back = the screen the door was on, left out when the same', () => {
    expect(photoScreenHref('/app/home')).toBe('/app/me/photo?return=%2Fapp%2Fhome');
    expect(photoScreenHref('/app/nights', '/app/tickets?o=1')).toBe('/app/me/photo?return=%2Fapp%2Fnights&back=%2Fapp%2Ftickets%3Fo%3D1');
  });
  it('from an event: the photo screen accepts the way back, and it leads to the same full address', () => {
    const q = new URL(photoDoorHref(EVENT)!, 'https://x.test').searchParams;
    expect(eventReturnFromBridge(returnPathFor(q.get('return')))).toBe(EVENT);
  });
  it('from an event with no safe way back: null', () => {
    for (const bad of ['http://localhost:3000/event/abc', 'https://www.bachatacalendar.co.uk/event/abc', 'https://night.evil.com/', '']) expect(photoDoorHref(bad)).toBeNull();
    h.bridge = false;
    expect(photoDoorHref(EVENT)).toBeNull();
  });
});

describe('"Not now"', () => {
  it('hides the card, still after a reload, and brings it back after 3 days', () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T12:00:00Z') });
    show();
    fireEvent.click(screen.getByTestId('photo-nudge-not-now'));
    expect(card()).toBeNull();
    cleanup();
    vi.setSystemTime(Date.now() + 3 * DAY - 60_000);
    show();
    expect(card()).toBeNull();
    cleanup();
    vi.setSystemTime(Date.now() + 120_000);
    show();
    expect(card()).toBeTruthy();
  });
  it('is written for every event address, not for www alone, and holds only a date', () => {
    const set = vi.spyOn(Document.prototype, 'cookie', 'set');
    show();
    fireEvent.click(screen.getByTestId('photo-nudge-not-now'));
    expect(set.mock.calls[0][0]).toMatch(/^bc_photo_later=\d+; Domain=\.bachatacalendar\.co\.uk; Path=\/; Max-Age=259200; SameSite=Lax; Secure$/);
    set.mockRestore();
  });
  it('sign-out clears it: the next person is asked afresh', () => {
    show();
    fireEvent.click(screen.getByTestId('photo-nudge-not-now'));
    expect(document.cookie).toContain(PHOTO_LATER_COOKIE);
    cleanup();
    clearPersonScopedStorage();
    expect(document.cookie).not.toContain(PHOTO_LATER_COOKIE);
    show();
    expect(card()).toBeTruthy();
  });
  it('a broken cookie value shows the card', () => {
    document.cookie = `${PHOTO_LATER_COOKIE}=nonsense; Path=/`;
    show();
    expect(card()).toBeTruthy();
  });
  it('nothing to ask = no card', () => {
    show(false);
    expect(card()).toBeNull();
  });
});

describe('"Add my photo"', () => {
  it('a double tap is one navigation', () => {
    const seen: string[] = [];
    const Probe = () => { const l = useLocation(); const t = useNavigationType(); seen.push(`${t} ${l.key}`); return null; };
    const onGo = vi.fn();
    render(<MemoryRouter><Probe /><PhotoNudgeCard to="/app/me/photo" onGo={onGo} /></MemoryRouter>);
    fireEvent.click(screen.getByTestId('photo-nudge-add'));
    fireEvent.click(screen.getByTestId('photo-nudge-add'));
    expect(onGo).toHaveBeenCalledTimes(1);
    expect(new Set(seen).size).toBe(2); // the first screen, then ONE move
    expect(screen.queryByTestId('photo-nudge-not-now')).toBeNull();
  });
});
