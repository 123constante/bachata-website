// @vitest-environment jsdom
/** The one first-name rule on the seven other screens that save a first name (docs/briefs/name-rule-forms.md). */
import { setTestUser } from '@/modules/dancer-app/shell/testAuth';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({ save: vi.fn(), dancerSave: vi.fn(), about: vi.fn(), issue: vi.fn(), rpc: vi.fn(), stored: '', noName: false, complete: vi.fn() }));
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/saveMyDancerProfile', () => ({ saveMyDancerProfile: h.save }));
vi.mock('@/modules/dancer-app/api/rpc', async (o) => {
  const real = await o<{ fetchMyDancerEdit: () => Promise<unknown> }>();
  // Class join reads an account with no name; the profile editor keeps the fake backend.
  return { ...real, fetchMyDancerEdit: async () => (h.noName ? { first_name: null } : real.fetchMyDancerEdit()), saveMyDancerProfile: h.dancerSave };
});
vi.mock('@/modules/areas/shared/areaApi', async (o) => ({ ...(await o<object>()), saveMyRole: async () => ({}) }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.rpc }));
vi.mock('@/modules/organiser/claim-link/claimLinkApi', () => ({ saveAboutYou: h.about }));
vi.mock('@/hooks/useProfileCompletion', () => ({ useProfileCompletion: () => ({ status: 'incomplete', missing: ['first_name'], profileId: 'p1', refetch: h.complete }) }));
vi.mock('@/modules/areas/teacherProfileCheck/ensureMyTeachingRole', () => ({ ensureMyTeachingRole: async () => 'exists' }));
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: async () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { first_name: h.stored }, error: null }) }) }) }) }),
}));
vi.mock('@/components/profile/AvatarUpload', () => ({
  AvatarUpload: ({ onChange }: { onChange: (u: string) => void }) => <button type="button" data-testid="photo" onClick={() => onChange('https://x/new.jpg')}>photo</button>,
}));

import ClassJoinPage from '@/modules/class-join/ClassJoinPage';
import { TeacherAreaWithCheck } from '@/modules/areas/teacherProfileCheck/TeacherProfileCheck';
import AboutYouScreen, { type SavedAboutYou } from '@/modules/organiser/claim-link/AboutYouScreen';
import { AboutStep } from '@/modules/admin-organisers/join/AboutStep';
import { ISSUE_REFUSAL, linkBlockedReason } from '@/modules/admin-organisers/senderModel';
import { PersonScreens } from '@/modules/organiser/p3/onboarding/PersonFlow';
import { EMPTY_DRAFT } from '@/modules/organiser/p3/onboarding/personModel';
import { DANCER_SHAPES } from '@/modules/dancer-app/api/fixtures';
import { buildDelta, draftFromProfile, storedValueHints, validateDraft } from '@/modules/dancer-app/screens/me/model';
import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';

const SHORT = 'First name needs at least 3 letters.';
const LONG = 'First name can be 40 characters at most.';
class ResizeObserverStub { observe() {} unobserve() {} disconnect() {} }
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= ResizeObserverStub;

const wrap = (node: ReactNode, path = '/') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>
  </QueryClientProvider>,
);
const click = async (el: HTMLElement) => { await act(async () => { fireEvent.click(el); }); };

beforeEach(() => {
  sessionStorage.clear(); // the class invite keeps what is typed
  h.stored = '';
  h.noName = false;
  h.save.mockReset().mockResolvedValue({});
  h.dancerSave.mockReset().mockResolvedValue({});
  h.about.mockReset().mockResolvedValue({ kind: 'saved', profileComplete: true });
  h.complete.mockReset().mockResolvedValue({ status: 'complete', missing: [], profileId: 'p1' });
  h.issue.mockReset().mockResolvedValue(undefined);
  let redeemed = 0;
  h.rpc.mockReset().mockImplementation(async (fn: string) => {
    if (fn === 'peek_class_invite_v1') return { data: { valid: true, status: 'open', display_name: 'Al', event_name: 'Social', class_title: 'Basics', night_date: '2026-12-30', forward: false }, error: null };
    if (fn === 'ensure_my_dancer_profile_v1') return { data: { profile_id: 'p1', created: false }, error: null };
    return redeemed++ ? { data: { invite_id: 'i', nights_attached: 1, already: false }, error: null } : { data: null, error: { message: 'no_teacher_profile' } };
  });
  setTestUser({ id: 'u1' });
});
afterEach(() => { cleanup(); resetShell(); setTestUser(null); });

const about = (saved?: SavedAboutYou) => <AboutYouScreen saved={saved} userId="u1" signInEmail="a@b.co" onSaved={() => undefined} onSkip={() => undefined} />;
type Screen = { box: () => HTMLInputElement; go: () => HTMLElement; saved: () => unknown };
const SCREENS: [string, () => Promise<Screen>][] = [
  ['class join', async () => {
    h.noName = true;
    wrap(<Routes><Route path="/join/class/:token" element={<ClassJoinPage />} /></Routes>, '/join/class/tok');
    await click(await screen.findByText('Show me on the class'));
    await click(await screen.findByText('Beginner'));
    return { box: () => screen.getByLabelText('First name'), go: () => screen.getByText('Save and show me on the class'), saved: () => h.dancerSave.mock.calls[0]?.[0].first_name };
  }],
  ['teacher check', async () => {
    wrap(<TeacherAreaWithCheck><p>area</p></TeacherAreaWithCheck>);
    return { box: () => screen.getByLabelText('First name'), go: () => screen.getByRole('button', { name: 'Save and open my teacher area' }), saved: () => h.save.mock.calls[0]?.[0].first_name };
  }],
  ['claim, About you', async () => {
    wrap(about());
    return { box: () => screen.getByTestId('about-you-name') as HTMLInputElement, go: () => screen.getByTestId('about-you-save'), saved: () => h.about.mock.calls[0]?.[0].p_first_name };
  }],
  ['admin join', async () => {
    wrap(<AboutStep completion={{ missing: ['first_name'], profileId: 'p1' }} linked={false} onSaved={async () => undefined}
      preview={{ status: 'open', organiserName: 'Norte', inviterFirstName: null, emailHint: null, person: null, prefill: null }} />);
    return { box: () => screen.getByTestId('join-about-first-name') as HTMLInputElement, go: () => screen.getByTestId('join-about-save'), saved: () => h.save.mock.calls[0]?.[0].first_name };
  }],
  ['organiser add person', async () => {
    wrap(<PersonScreens held={EMPTY_DRAFT} organiser={null} userId="u1" writes={{ run: h.issue, skipAbout: async () => undefined }} theme="light" onExit={() => undefined} onDone={() => undefined} />);
    return { box: () => screen.getByTestId('p3-ob-name') as HTMLInputElement, go: () => screen.getByTestId('p3-ob-continue'), saved: () => h.issue.mock.calls[0]?.[0].patch.first_name };
  }],
];

describe.each(SCREENS)('%s', (_n, open) => {
  it.each([['Jo', SHORT], ['J.R.', SHORT], ['x'.repeat(41), LONG]])('refuses %j, says why, keeps it in the box', async (name, message) => {
    const s = await open();
    fireEvent.change(s.box(), { target: { value: name } });
    await click(s.go());
    expect(screen.getAllByText(message).length).toBeGreaterThan(0);
    expect(s.box().value).toBe(name);
    expect(s.saved()).toBeUndefined();
  });
  it('saves a good name, spaces tidied', async () => {
    const s = await open();
    fireEvent.change(s.box(), { target: { value: ' Ana  Maria ' } });
    await click(s.go());
    await waitFor(() => expect(s.saved()).toBe('Ana Maria'));
  });
});

describe('a short name already stored', () => {
  it('teacher check: shows in the box with the reason; typing wins over the read', async () => {
    h.stored = 'Jo';
    wrap(<TeacherAreaWithCheck><p>area</p></TeacherAreaWithCheck>);
    await waitFor(() => expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('Jo'));
    expect(screen.getByTestId('teacher-check-name-error').textContent).toBe(SHORT);
    cleanup();
    wrap(<TeacherAreaWithCheck><p>area</p></TeacherAreaWithCheck>);
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Ana' } });
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('Ana');
  });
  it.each([['untouched', false], ['retyped the same', true]])('claim: a new photo still saves, the name is not sent (%s)', async (_n, retype) => {
    wrap(about({ firstName: 'Jo', avatarUrl: 'https://x/old.jpg' }));
    const box = screen.getByTestId('about-you-name');
    if (retype) { fireEvent.change(box, { target: { value: 'Joa' } }); fireEvent.change(box, { target: { value: 'Jo' } }); }
    await click(screen.getByTestId('photo'));
    await click(screen.getByTestId('about-you-save'));
    expect(h.save).toHaveBeenCalledWith({ avatar_url: 'https://x/new.jpg' });
    expect(h.about.mock.calls[0][0].p_first_name).toBeNull();
  });
  it('claim: the host read nothing, so a typed name and photo are still written', async () => {
    wrap(about());
    fireEvent.change(screen.getByTestId('about-you-name'), { target: { value: 'Joanna' } });
    await click(screen.getByTestId('photo'));
    await click(screen.getByTestId('about-you-save'));
    expect(h.save).toHaveBeenCalledWith({ first_name: 'Joanna', avatar_url: 'https://x/new.jpg' });
    // The row is made first: the profile write raises for an account that has none.
    expect(h.about.mock.invocationCallOrder[0]).toBeLessThan(h.save.mock.invocationCallOrder[0]);
  });
  it('claim: the host read nothing and the claim save is refused, so no profile write runs', async () => {
    h.about.mockResolvedValue({ kind: 'failed' });
    wrap(about());
    fireEvent.change(screen.getByTestId('about-you-name'), { target: { value: 'Joanna' } });
    await click(screen.getByTestId('photo'));
    await click(screen.getByTestId('about-you-save'));
    expect(h.about).toHaveBeenCalled();
    expect(h.save).not.toHaveBeenCalled();
  });
  it('profile editor: other fields still save, a calm hint shows, only a changed name is refused', () => {
    const p = { ...DANCER_SHAPES.fourFieldComplete.profile!, first_name: 'Jo' };
    const d = { ...draftFromProfile(p), bio: 'Hi' };
    expect(validateDraft(d, p)).toEqual({});
    expect(buildDelta(p, d)).toEqual({ bio: 'Hi' });
    expect(storedValueHints(d, p).first_name).toBe(SHORT);
    expect(validateDraft({ ...d, first_name: 'Al' }, p).first_name).toBe(SHORT);
  });
  it('profile editor: stored double spaces are not a change; a typed name is tidied', () => {
    const p = { ...DANCER_SHAPES.fourFieldComplete.profile!, first_name: 'Ana  Maria' };
    expect(buildDelta(p, draftFromProfile(p))).toEqual({});
    expect(buildDelta(p, { ...draftFromProfile(p), first_name: 'Eva  Maria ' })).toEqual({ first_name: 'Eva Maria' });
  });
});

it('profile editor: refuses a 2-letter name, keeps it in the box, Save is off', async () => {
  renderInShell({ path: '/app/me/edit', backend: { shape: 'fourFieldComplete' } });
  await screen.findByTestId('dancer-screen-edit');
  const box = document.getElementById('first_name') as HTMLInputElement;
  fireEvent.change(box, { target: { value: 'Jo' } });
  expect(screen.getByTestId('error-first_name').textContent).toBe(SHORT);
  expect(box.value).toBe('Jo');
  expect((screen.getByTestId('edit-save') as HTMLButtonElement).disabled).toBe(true);
});

it.each([['', null], ['Ana', null], ['Jo', SHORT], ['x'.repeat(41), LONG]])('admin invite link: first name %j -> %j', (name, reason) => {
  expect(linkBlockedReason('ana@example.com', name)).toBe(reason);
  expect(ISSUE_REFUSAL.invalid_first_name.text).toBe(`${SHORT} ${LONG}`);
});

it('no signal: the typed name stays after a failed save', async () => {
  h.save.mockRejectedValue(new TypeError('Failed to fetch'));
  const s = await SCREENS[1][1]();
  fireEvent.change(s.box(), { target: { value: 'Ana' } });
  await click(s.go());
  expect((await screen.findByTestId('teacher-check-save-error')).textContent).toContain('Your answers are kept');
  expect(s.box().value).toBe('Ana');
});
