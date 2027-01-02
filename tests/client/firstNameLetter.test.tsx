// @vitest-environment jsdom
/** The one first-name rule (3 letters in any language, 40 characters) and every screen that uses it. P497 began it with "one letter". */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({
  row: { first_name: null as string | null },
  hold: null as Promise<void> | null,
  save: vi.fn(),
  missing: ['first_name'] as string[],
}));
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: async () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => { await h.hold; return { data: h.row, error: null }; } }) }) }) }),
}));
vi.mock('@/hooks/useProfileCompletion', () => ({
  useProfileCompletion: () => ({ status: 'incomplete', missing: h.missing, profileId: 'p1', refetch: async () => ({ status: 'incomplete', missing: ['avatar_url'], profileId: 'p1' }) }),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/lib/saveMyDancerProfile', () => ({ saveMyDancerProfile: h.save }));
vi.mock('@/modules/setup-profile/profileFinishApi', () => ({ readProfileFinish: async () => ({ more: [] }), saveProfileFinish: vi.fn(), finishSaveError: () => 'x', onFinishSaved: () => () => {} }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/profile/AvatarUpload', () => ({ AvatarUpload: ({ onChange }: { onChange: (u: string) => void }) => <button type="button" onClick={() => onChange('https://img.example/a.jpg')}>Upload photo</button> }));

import { FIRST_NAME_EMPTY, FIRST_NAME_TOO_LONG, FIRST_NAME_TOO_SHORT, cleanFirstName, firstNameHint, firstNameProblem } from '@/modules/dancer-app/firstNameRule';
import { missingProfileFields } from '@/lib/profileCompletion';
import { NameCard } from '@/modules/dancer-app/screens/onboarding/steps';
import { PosterName } from '@/modules/dancer-app/screens/onboarding/PosterSteps';
import { NameNeon } from '@/modules/dancer-app/screens/onboarding/neon/NeonAuthSteps';
import { FinishProfileScreen } from '@/pages/FinishProfile';

beforeEach(() => {
  h.row = { first_name: null };
  h.hold = null;
  h.missing = ['first_name'];
  h.save.mockReset().mockResolvedValue({});
});
afterEach(cleanup);

const CASES: Array<[string, string, string | null]> = [
  ['empty', '', FIRST_NAME_EMPTY],
  ['only spaces', '   ', FIRST_NAME_EMPTY],
  ['hyphen', '-', FIRST_NAME_TOO_SHORT],
  ['em dash', '\u2014', FIRST_NAME_TOO_SHORT],
  ['1 letter', 'A', FIRST_NAME_TOO_SHORT],
  ['2 letters', 'Al', FIRST_NAME_TOO_SHORT],
  ['2 letters padded', '  Jo  ', FIRST_NAME_TOO_SHORT],
  ['dots do not count', 'J.R.', FIRST_NAME_TOO_SHORT],
  ['3 letters', 'Ana', null],
  ['hyphenated', 'Jo-Ann', null],
  ['non-latin, 4', '\u0410\u043d\u043d\u0430', null],
  ['non-latin, 2', '\u674e\u5a1c', FIRST_NAME_TOO_SHORT],
  ['double spaces', '  Ana   Maria ', null],
  ['40 characters', 'a'.repeat(40), null],
  ['41 characters', 'a'.repeat(41), FIRST_NAME_TOO_LONG],
];

describe('the rule', () => {
  it.each(CASES)('%s', (_n, v, want) => expect(firstNameProblem(v)).toBe(want));
  it('what is saved: ends trimmed, double spaces made single', () => expect(cleanFirstName('  Ana   Maria ')).toBe('Ana Maria'));
  it('guides while typing, refuses only after a tap', () => {
    expect(firstNameHint('Al', false)).toEqual({ tone: 'guide', text: '1 more letter.' });
    expect(firstNameHint('A', false)).toEqual({ tone: 'guide', text: '2 more letters.' });
    expect(firstNameHint('Al', true)).toEqual({ tone: 'error', text: FIRST_NAME_TOO_SHORT });
    expect(firstNameHint('Ana', false)).toEqual({ tone: 'ok', text: 'Your profile will say Ana' });
  });
});

describe('profile completion', () => {
  const row = (first_name: string | null) => ({ first_name, based_city_id: 'c1', dance_role: 'Leader', avatar_url: 'a.jpg' });
  it.each([['D', true], ['Al', true], ['J.R.', true], ['', true], [null, true], ['a'.repeat(41), true], ['Ana', false], [' Ana ', false]] as [string | null, boolean][])('%s counts as missing: %s', (name, missing) =>
    expect(missingProfileFields(row(name))).toEqual(missing ? ['first_name'] : []));
});

const onSubmit = vi.fn();
const profile = { first_name: '', display_name: '' } as never;
const box = () => screen.getByLabelText(/^First name/) as HTMLInputElement;
const go = () => screen.getByRole('button', { name: /continue/i }) as HTMLButtonElement;
const type = (v: string) => fireEvent.change(box(), { target: { value: v } });

describe.each([
  ['NameCard', () => <NameCard profile={profile} busy={false} error={null} onSubmit={onSubmit} />],
  ['NameNeon', () => <NameNeon profile={profile} busy={false} error={null} onSubmit={onSubmit} />],
] as [string, () => JSX.Element][])('%s: off, with the reason', (_name, make) => {
  it.each(CASES)('%s', (_n, v, want) => {
    onSubmit.mockClear();
    render(make());
    type(v);
    expect(box().value).toBe(v);
    expect(go().disabled).toBe(want !== null);
    if (want) expect(screen.getByText(want === FIRST_NAME_EMPTY ? 'Enter your first name to continue.' : want)).toBeTruthy();
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(onSubmit).toHaveBeenCalledTimes(want === null ? 1 : 0);
    if (want === null) expect(onSubmit.mock.calls[0][0].first_name).toBe(cleanFirstName(v));
  });
});

/** The cream step: Continue is off and the line under it always says why. */
describe('PosterName: off, with the reason', () => {
  const poster = (p: Partial<Parameters<typeof PosterName>[0]> = {}) => <PosterName frame={{ card: { name: '', line: '' } }} profile={profile} busy={false} error={null} onSubmit={onSubmit} {...p} />;
  beforeEach(() => onSubmit.mockClear());

  it.each(CASES)('%s', (_n, v, want) => {
    render(poster());
    type(v);
    expect(go().disabled).toBe(want !== null);
    const why = screen.getByTestId('onboarding-why').textContent;
    if (want === FIRST_NAME_EMPTY) expect(why).toBe('Type your first name.');
    else if (want === FIRST_NAME_TOO_LONG) expect(why).toBe('40 characters at most. Take off 1.');
    else if (want) expect(why).toMatch(/[123] more letters?\.$/);
    else expect(why).toBe('');
    fireEvent.click(go());
    expect(box().value).toBe(v);
    expect(onSubmit.mock.calls).toEqual(want ? [] : [[{ first_name: cleanFirstName(v) }]]);
  });

  it('the keyboard key never sends a refused name, and the reason goes once it passes', () => {
    render(poster());
    type('Al');
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByTestId('onboarding-why').textContent).toBe('1 more letter.');
    type('Ali');
    expect(screen.getByTestId('onboarding-why').textContent).toBe('');
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('a saved short name: a line says why and it is in the box', () => {
    render(poster({ profile: { first_name: 'D', display_name: '' } as never }));
    expect(screen.getByText(/Names now need 3 letters or more\./).textContent).toBe('Your name is saved as \u201cD\u201d. Names now need 3 letters or more.');
    expect(box().value).toBe('D');
  });

  it('busy: neither the button nor the key sends again, and what was sent stays in the box', () => {
    const r = render(poster());
    type('Ana');
    r.rerender(poster({ busy: true }));
    type('Anabel');
    expect(box().value).toBe('Ana');
    expect(go().disabled).toBe(true);
    expect(screen.getByTestId('onboarding-why').textContent).toBe('Saving\u2026');
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('a failed save keeps the name and says Try again', () => {
    const r = render(poster());
    type('Ana');
    r.rerender(poster({ error: 'No connection' }));
    expect(box().value).toBe('Ana');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});

describe('Finish your profile, the plain form', () => {
  const mount = () => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/finish-profile']}><FinishProfileScreen /></MemoryRouter></QueryClientProvider>);
  const saveButton = () => screen.getByRole('button', { name: 'Save' });

  it('refuses a 2-letter name on a tap and sends nothing, another answer or not', () => {
    h.missing = ['first_name', 'avatar_url'];
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Upload photo' }));
    type('Al');
    fireEvent.click(saveButton());
    expect(screen.getByRole('alert').textContent).toBe(FIRST_NAME_TOO_SHORT);
    expect(document.activeElement).toBe(box());
    expect(h.save).not.toHaveBeenCalled();
    expect(box().value).toBe('Al');
  });

  it('a saved short name is in the box with the heading, answers a tap, and the full name saves', async () => {
    h.row = { first_name: 'D' };
    mount();
    expect(await screen.findByRole('heading', { name: 'Type your full first name' })).toBeTruthy();
    expect(box().value).toBe('D');
    expect(document.activeElement).toBe(box());
    fireEvent.click(saveButton());
    expect(screen.getByRole('alert').textContent).toBe(FIRST_NAME_TOO_SHORT);
    type(' Dana ');
    fireEvent.click(saveButton());
    await waitFor(() => expect(h.save).toHaveBeenCalledWith({ first_name: 'Dana' }));
  });

  it('the short name untouched does not stop the photo from saving', async () => {
    h.row = { first_name: 'D' };
    h.missing = ['first_name', 'avatar_url'];
    mount();
    await screen.findByText('Type your full first name');
    fireEvent.click(screen.getByRole('button', { name: 'Upload photo' }));
    fireEvent.click(saveButton());
    await waitFor(() => expect(h.save).toHaveBeenCalledWith({ avatar_url: 'https://img.example/a.jpg' }));
  });

  it('typed before the stored name is read: the typed name stays; a failed save keeps it', async () => {
    let land!: () => void;
    h.hold = new Promise((r) => { land = r; });
    h.row = { first_name: 'D' };
    h.save.mockRejectedValue(new Error('offline'));
    mount();
    type('Dana');
    land();
    await screen.findByText('Type your full first name');
    expect(box().value).toBe('Dana');
    fireEvent.click(saveButton());
    expect((await screen.findByRole('alert')).textContent).toMatch(/save your profile/);
    expect(box().value).toBe('Dana');
  });
});
