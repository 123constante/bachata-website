// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { installJsdomPolyfills } from '../../../../../tests/client/jsdomPolyfills';
import { buildPublicDancerPage, partnerYearsLine, NO_EXTRAS, type PublicPageExtras } from '../model';
import { flags } from '@/lib/featureFlags';
import { SHAPES, type ShapeKey } from './shapes';
import { mapDancerPublicProfile } from '@/modules/profile/dancerPublicProfile';
import { PublicDancerPageV2 } from '../PublicDancerPageV2';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null, authStatus: 'ready' }) }));
vi.mock('@/lib/goingCheckin', () => ({ GOING_CHECKIN_ENABLED: false }));

const view = (key: ShapeKey, over: Record<string, unknown> = {}, details: Record<string, unknown> = {}) => {
  const rec = SHAPES[key] as Record<string, unknown>;
  const merged = { ...rec, ...over, dancing_role_details: { ...((rec.dancing_role_details as object) ?? {}), ...details } };
  return mapDancerPublicProfile(merged as never);
};
const mount = (v: ReturnType<typeof view>, extras: PublicPageExtras = NO_EXTRAS, props: { back?: boolean } = {}) =>
  render(
    <MemoryRouter>
      <PublicDancerPageV2 model={buildPublicDancerPage(v, extras)} profileId="x" pathname="/dancers/x" {...props} />
    </MemoryRouter>,
  );
const rows = () => Array.from(document.querySelectorAll('[data-testid^="m1-"]')).map((e) => e.getAttribute('data-testid'));

beforeEach(() => { installJsdomPolyfills(); (flags as { dancerPageFields: boolean }).dancerPageFields = true; });
afterEach(() => { cleanup(); (flags as { dancerPageFields: boolean }).dancerPageFields = false; });

describe('partnerYearsLine', () => {
  it.each([
    [2, 5, '2-5 years'], [5, 5, '5 years'], [1, 1, '1 year'], [2, null, '2+ years'], [null, 5, 'Up to 5 years'],
    [0, 0, null], [null, null, null], [6, 2, null], [0, 4, '0-4 years'],
  ])('%s,%s -> %s', (a, b, out) => expect(partnerYearsLine(a as number | null, b as number | null)).toBe(out));
});

describe('flag off', () => {
  it('keeps the teal page', () => {
    (flags as { dancerPageFields: boolean }).dancerPageFields = false;
    mount(view('complete + all extras'));
    expect(document.querySelector('[data-look="m1"]')).toBeNull();
    expect(screen.getByText('DANCER')).toBeTruthy();
  });
});

describe('flag on', () => {
  it('full shape shows every row', () => {
    mount(view('complete + all extras', {}, { partner_years_min: 2, partner_years_max: 5 }), { bio: 'I dance.', languages: ['en', 'es'], whatsapp: '+44 7700 900123' });
    expect(rows()).toEqual(['m1-role', 'm1-city', 'm1-from', 'm1-languages', 'm1-dancing', 'm1-styles', 'm1-songs', 'm1-achievements', 'm1-about']);
    expect(screen.getByText('Looking for a partner')).toBeTruthy();
    expect(screen.getByText('2-5 years')).toBeTruthy();
    expect(screen.getByText('Footwork')).toBeTruthy();
    expect(screen.getByText('Weekday evenings')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/7700/);
    expect(document.querySelector('a[href^="mailto:"], a[href*="wa.me"]')).toBeNull();
  });
  it.each(['photoless', 'nameless', 'surname hidden', 'long name'] as ShapeKey[])('%s: no empty rows, one h1, Back is exactly "Back"', (k) => {
    mount(view(k));
    expect(rows()).toEqual(rows().filter((r) => ['m1-city'].includes(r as string)));
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByTestId('dancer-back').textContent?.trim()).toBe('Back');
    expect(screen.queryByTestId('dancer-practice')).toBeNull();
  });
  it('back={false} drops Back', () => {
    mount(view('photoless'), NO_EXTRAS, { back: false });
    expect(screen.queryByTestId('dancer-back')).toBeNull();
  });
  it.each([
    ['min only', { partner_years_min: 2 }, '2+ years'], ['max only', { partner_years_max: 5 }, 'Up to 5 years'],
    ['equal', { partner_years_min: 5, partner_years_max: 5 }, '5 years'],
  ])('partner years %s', (_n, d, text) => {
    mount(view('complete + all extras', {}, d));
    expect(screen.getByText(text)).toBeTruthy();
  });
  it.each([['min>max', { partner_years_min: 6, partner_years_max: 2 }], ['none', {}]])('partner years %s hides the Dancing column', (_n, d) => {
    mount(view('complete + all extras', {}, d));
    const cols = screen.getByTestId('dancer-m1-partner-cols').textContent ?? '';
    expect(cols).not.toMatch(/years/);
  });
  it('looking_for_partner false: no partner block', () => {
    mount(view('complete + all extras', {}, { looking_for_partner: false }));
    expect(screen.queryByText('Looking for a partner')).toBeNull();
  });
  it('10 songs and 10 achievements, one per line', () => {
    const ten = Array.from({ length: 10 }, (_, i) => `Item ${i}`);
    mount(view('complete + all extras', {}, { favorite_songs: ten, achievements: ten }));
    expect(screen.getByTestId('m1-songs').querySelectorAll('li')).toHaveLength(10);
    expect(screen.getByTestId('m1-achievements').querySelectorAll('li')).toHaveLength(10);
  });
  it('bio is text, long bio clamps and toggles', () => {
    mount(view('photoless'), { bio: '<b>x</b> ' + 'word '.repeat(400), languages: [], whatsapp: null });
    expect(screen.getByTestId('dancer-m1-bio-text').textContent).toContain('<b>x</b>');
    expect(document.querySelector('[data-testid="m1-about"] b')).toBeNull();
    const t = screen.getByTestId('dancer-m1-bio-toggle');
    expect(t.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(t);
    expect(t.getAttribute('aria-expanded')).toBe('true');
  });
  it('short bio has no Read more', () => {
    mount(view('photoless'), { bio: 'Hi', languages: [], whatsapp: null });
    expect(screen.queryByTestId('dancer-m1-bio-toggle')).toBeNull();
  });
});
